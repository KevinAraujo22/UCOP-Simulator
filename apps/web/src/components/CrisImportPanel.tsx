import { useState, type ChangeEvent, type FormEvent } from 'react';
import { isCrisBackup, type CrisBackup, type Sheet } from '@ucop/shared';
import { crisToSheets, fetchCris } from '@client/cris';

interface Props {
  /** Fichas que já existem: não são importadas de novo nem sobrescritas. */
  existing: Sheet[];
  onImport(sheets: Sheet[]): void;
  onClose(): void;
}

/** Importação de fichas do C.R.I.S., por link público ou pelo arquivo de backup. */
export function CrisImportPanel({ existing, onImport, onClose }: Props) {
  const [links, setLinks] = useState('');
  const [wholeAccount, setWholeAccount] = useState(true);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<string[]>([]);
  const [backup, setBackup] = useState<CrisBackup | null>(null);

  const run = async (load: () => Promise<{ backup: CrisBackup; errors: string[] }>) => {
    setBusy(true);
    setReport([]);
    try {
      const { backup: found, errors } = await load();
      if (found.fichas.length) setBackup(found);
      const { sheets, notes } = await crisToSheets(found);
      const known = new Set(existing.map((s) => s.id));
      const fresh = sheets.filter((s) => !known.has(s.id));
      if (fresh.length) onImport(fresh);
      const skipped = sheets.length - fresh.length;
      setReport([
        `${fresh.length} ficha(s) importada(s).`,
        ...(skipped ? [`${skipped} já estava(m) aqui e não mudou(aram).`] : []),
        ...errors,
        ...notes.flatMap((n) => n.warnings.map((w) => `${n.name}: ${w}`)),
      ]);
    } catch (err) {
      setReport([err instanceof Error ? err.message : String(err)]);
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(() => fetchCris(links, wholeAccount));
  };

  const upload = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    void run(async () => {
      let raw: unknown;
      try {
        raw = JSON.parse(await file.text());
      } catch {
        raw = null;
      }
      if (!isCrisBackup(raw)) throw new Error('Este arquivo não é um backup do C.R.I.S.');
      return { backup: raw, errors: [] };
    }).finally(() => {
      input.value = '';
    });
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-cris-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <form className="panel-box stack" onSubmit={submit}>
      <strong>Importar do C.R.I.S.</strong>
      <span className="muted small">
        Deixe a ficha pública no C.R.I.S. e cole o link dela. Não pedimos senha: o seu navegador lê a ficha direto de lá (só a cópia do retrato passa pelo nosso servidor). O C.R.I.S. sai
        do ar em 23/12/2026; depois disso, só pelo arquivo de backup.
      </span>
      <label>
        Links das fichas (um por linha)
        <textarea
          value={links}
          onChange={(e) => setLinks(e.target.value)}
          rows={3}
          placeholder="https://crisordemparanormal.com/agente/..."
          autoFocus
        />
      </label>
      <label className="check small">
        <input type="checkbox" checked={wholeAccount} onChange={(e) => setWholeAccount(e.target.checked)} /> Trazer também as outras
        fichas públicas da mesma conta
      </label>
      <div className="row wrap">
        <button className="primary" disabled={busy || !links.trim()}>
          {busy ? 'Importando…' : 'Importar'}
        </button>
        <label className="button file-button">
          Enviar arquivo de backup
          <input type="file" accept="application/json,.json" onChange={upload} disabled={busy} />
        </label>
        {backup && (
          <button type="button" onClick={download}>
            Guardar backup original
          </button>
        )}
        <button type="button" onClick={onClose} disabled={busy}>
          Fechar
        </button>
      </div>
      {report.length > 0 && (
        <ul className="small" role="status">
          {report.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      )}
    </form>
  );
}
