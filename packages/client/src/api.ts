const TOKEN_KEY = 'ucop.token';

/**
 * Endereço do servidor. No site é vazio (mesma origem); no app de celular é o endereço
 * que o jogador informou (ex.: https://xxxx.trycloudflare.com ou http://192.168.0.10:3333).
 */
let API_BASE = '';

export function setApiBase(url: string): void {
  API_BASE = url.replace(/\/+$/, '');
}

export function getApiBase(): string {
  return API_BASE;
}

/** Monta a URL completa de um caminho do servidor (/api/..., /uploads/...). */
export function apiUrl(path: string): string {
  return API_BASE + path;
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function storeToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // armazenamento indisponível: segue só em memória
  }
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    /** Corpo da resposta de erro (ex.: a versão atual, num conflito 409). */
    public body?: unknown,
  ) {
    super(message);
  }
}

interface ApiOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  form?: FormData;
}

/** Chamada à API REST com o token JWT atual. */
export async function api<T>(path: string, opts: ApiOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getStoredToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form;
  else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.body);
  }
  const res = await fetch(apiUrl(path), { method: opts.method ?? (body ? 'POST' : 'GET'), headers, body });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const fallback = res.status === 413 ? 'Arquivo grande demais' : `Erro ${res.status}`;
    // A hospedagem pode responder com um erro próprio, em outro formato.
    const { error } = data as { error?: unknown };
    throw new ApiError(res.status, typeof error === 'string' ? error : fallback, data);
  }
  return data as T;
}

/** Acima disto a imagem é reduzida antes do envio (o site aceita até 4 MB por arquivo). */
const SHRINK_ABOVE_BYTES = 1.5 * 1024 * 1024;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

/** Mapas e fotos grandes viram WEBP menor. GIF fica como está, para não perder a animação. */
async function shrinkImage(file: File): Promise<Blob> {
  if (file.size <= SHRINK_ABOVE_BYTES || file.type === 'image/gif') return file;
  try {
    const bitmap = await createImageBitmap(file);
    let best: Blob = file;
    for (const [side, quality] of [[4096, 0.85], [3072, 0.8], [2048, 0.75]] as const) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const out = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
      if (out && out.size < best.size) best = out;
      if (best.size <= MAX_IMAGE_BYTES) break;
    }
    bitmap.close();
    return best;
  } catch {
    return file; // formato que o navegador não abre: o servidor decide
  }
}

/** Envia uma imagem para a campanha e devolve a URL em /uploads. */
export async function uploadImage(campaignId: string, file: File): Promise<string> {
  const form = new FormData();
  form.append('file', await shrinkImage(file), file.name);
  const { url } = await api<{ url: string }>(`/api/campaigns/${campaignId}/uploads`, { form });
  return url;
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
