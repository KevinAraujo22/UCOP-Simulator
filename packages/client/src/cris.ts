/**
 * Busca fichas no C.R.I.S. e as transforma em fichas daqui. A leitura sai do navegador direto
 * para o banco deles, só de fichas públicas e sem senha. O nosso servidor só entra para copiar
 * o retrato, que o C.R.I.S. não deixa outro site ler.
 */
import { convertCrisDoc, CRIS_BACKUP_FORMAT, crisAgentId, type CrisBackup, type CrisDoc, type Sheet } from '@ucop/shared';
import { apiUrl } from './api';
import { imageToPortrait, OFFLINE_CAMPAIGN_ID, OFFLINE_USER_ID } from './offline/engine';

const BASE = 'https://firestore.googleapis.com/v1/projects/cris-ordem-paranormal/databases/(default)/documents';

async function getAgent(id: string): Promise<CrisDoc> {
  const r = await fetch(`${BASE}/characters/${encodeURIComponent(id)}`);
  if (r.status === 403) throw new Error('a ficha está privada no C.R.I.S.');
  if (r.status === 404) throw new Error('ficha não encontrada');
  if (!r.ok) throw new Error(`o C.R.I.S. respondeu ${r.status}`);
  return (await r.json()) as CrisDoc;
}

async function publicAgentsOf(uid: string): Promise<CrisDoc[]> {
  const equals = (fieldPath: string, value: object) => ({ fieldFilter: { field: { fieldPath }, op: 'EQUAL', value } });
  const r = await fetch(`${BASE}:runQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'characters' }],
        where: {
          compositeFilter: { op: 'AND', filters: [equals('uid', { stringValue: uid }), equals('private', { booleanValue: false })] },
        },
      },
    }),
  });
  if (!r.ok) throw new Error(`o C.R.I.S. respondeu ${r.status}`);
  return ((await r.json()) as { document?: CrisDoc }[]).flatMap((x) => (x.document ? [x.document] : []));
}

async function asDataUrl(url: string): Promise<string> {
  const r = url.startsWith('data:')
    ? await fetch(url)
    : await fetch(url).catch(() => fetch(apiUrl(`/api/cris/image?url=${encodeURIComponent(url)}`)));
  if (!r.ok) throw new Error(String(r.status));
  const blob = await r.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

const portraitUrl = (doc: CrisDoc) => (doc.fields?.sheetPictureURL as { stringValue?: string } | undefined)?.stringValue ?? '';

/** Busca as fichas dos links colados e devolve o mesmo formato do arquivo de `salvar-cris.html`. */
export async function fetchCris(input: string, wholeAccount: boolean): Promise<{ backup: CrisBackup; errors: string[] }> {
  const ids = [...new Set(input.split(/\s+/).flatMap((part) => crisAgentId(part) ?? []))];
  if (!ids.length) throw new Error('Cole o link de pelo menos uma ficha do C.R.I.S.');
  const docs = new Map<string, CrisDoc>();
  const accounts = new Set<string>();
  const errors: string[] = [];
  for (const id of ids) {
    try {
      const doc = await getAgent(id);
      docs.set(doc.name, doc);
      const uid = (doc.fields?.uid as { stringValue?: string } | undefined)?.stringValue;
      if (wholeAccount && uid && !accounts.has(uid)) {
        accounts.add(uid);
        try {
          for (const other of await publicAgentsOf(uid)) docs.set(other.name, other);
        } catch {
          errors.push('Não deu para listar as outras fichas da conta. Cole os links um a um.');
        }
      }
    } catch (err) {
      // fetch sem resposta (sem rede ou site fora do ar) vem como TypeError.
      errors.push(`${id}: ${err instanceof TypeError ? 'sem resposta do C.R.I.S.' : (err as Error).message}`);
    }
  }

  const imagens: Record<string, string> = {};
  for (const doc of docs.values()) {
    const url = portraitUrl(doc);
    if (!url.startsWith('https://')) continue;
    try {
      imagens[url] = await asDataUrl(url);
    } catch {
      // Sem a imagem a ficha ainda vem; o aviso aparece na importação.
    }
  }
  return {
    backup: { formato: CRIS_BACKUP_FORMAT, versao: 1, salvoEm: new Date().toISOString(), fichas: [...docs.values()], imagens },
    errors,
  };
}

export interface CrisImport {
  sheets: Sheet[];
  /** Avisos por ficha. */
  notes: { name: string; warnings: string[] }[];
}

/** Converte um backup em fichas de Ordem 1, já com o retrato reduzido. */
export async function crisToSheets(backup: CrisBackup): Promise<CrisImport> {
  const sheets: Sheet[] = [];
  const notes: CrisImport['notes'] = [];
  for (const doc of backup.fichas) {
    try {
      const c = convertCrisDoc(doc);
      if (c.portrait) {
        try {
          const source = backup.imagens?.[c.portrait] ?? (await asDataUrl(c.portrait));
          if (!source.startsWith('data:image/')) throw new Error('não é imagem');
          const blob = await (await fetch(source)).blob();
          c.data.portrait = await imageToPortrait(new File([blob], 'retrato', { type: blob.type }));
        } catch {
          c.warnings.push('O retrato não pôde ser copiado. Envie a imagem de novo pela ficha.');
        }
      }
      sheets.push({
        id: c.id,
        campaignId: OFFLINE_CAMPAIGN_ID,
        ownerId: OFFLINE_USER_ID,
        system: 'op1',
        name: c.name,
        data: c.data,
        updatedAt: new Date().toISOString(),
      });
      notes.push({ name: c.name, warnings: c.warnings });
    } catch {
      notes.push({ name: doc.name?.split('/').pop() ?? 'ficha', warnings: ['Não consegui converter esta ficha. Guarde o arquivo de backup.'] });
    }
  }
  return { sheets, notes };
}
