export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: Record<string, string>,
  ) {
    super(message);
  }
}
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
    credentials: 'same-origin',
    cache: 'no-store',
  });
  const data = await response
    .json()
    .catch(() => ({ error: 'No se pudo conectar con el servidor.' }));
  if (!response.ok) {
    if (response.status === 401 && !path.includes('/auth/login') && typeof window !== 'undefined')
      window.location.assign('/login');
    throw new ApiError(data.error || 'Ocurrió un error.', response.status, data.details);
  }
  return data as T;
}
export const jsonBody = (value: unknown) => JSON.stringify(value);
export async function download(path: string, filename: string) {
  const r = await fetch(`/api${path}`, { credentials: 'same-origin' });
  if (!r.ok) {
    const d = await r.json().catch(() => ({}));
    throw new Error(d.error || 'No se pudo descargar el archivo.');
  }
  const url = URL.createObjectURL(await r.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
