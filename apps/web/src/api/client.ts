import { lang, t } from '@/lib/i18n';
import { ApiError } from './error';
import type { Role, Session } from './types';

/** Page size for lists that a person chooses from, so nobody is left out. The largest the API accepts. */
export const EVERYTHING = 5000;

export type Query = Record<string, string | number | null | undefined>;
interface ApiRequest {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  query: Record<string, string>;
  body?: unknown;
  token: string | null;
  role: Role | null;
}

/** Kept in memory only, never in localStorage. */
export const credentials: { token: string | null; role: Role | null } = { token: null, role: null };

let onSessionExpired: () => void = () => {};
export function setSessionExpiredHandler(handler: () => void) {
  onSessionExpired = handler;
}

/** Returns false when the refresh cookie belongs to another account. This tab must not continue as that person. */
let onSessionRefreshed: (session: Session) => boolean = () => false;
export function setSessionRefreshedHandler(handler: (session: Session) => boolean) {
  onSessionRefreshed = handler;
}

async function toApiError(response: Response): Promise<ApiError> {
  const body = await response.json().catch(() => null);
  return new ApiError(response.status, body?.code ?? 'UNKNOWN', body?.message ?? t('Máy chủ gặp lỗi. Vui lòng thử lại.'), body?.details);
}

function fetchApi(request: ApiRequest): Promise<Response> {
  const search = new URLSearchParams(request.query).toString();
  const headers: Record<string, string> = {};
  if (request.token) headers.Authorization = `Bearer ${request.token}`;
  if (request.role) headers['X-Active-Role'] = request.role;
  // The API writes its messages in this language.
  headers['Accept-Language'] = lang.value;
  const isForm = request.body instanceof FormData;
  if (request.body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  return fetch(`/api/v1${request.path}${search ? `?${search}` : ''}`, {
    method: request.method,
    headers,
    credentials: 'same-origin',
    body: request.body === undefined ? undefined : isForm ? (request.body as FormData) : JSON.stringify(request.body),
  });
}

// One refresh at a time, so parallel 401 responses do not rotate the token twice.
let refreshing: Promise<boolean> | null = null;
function refreshToken(): Promise<boolean> {
  refreshing ??= (async () => {
    const response = await fetchApi({ method: 'POST', path: '/auth/refresh', query: {}, token: null, role: null });
    if (!response.ok) return false;
    const session = (await response.json()) as Session;
    // The cookie is shared by every tab. A later login in another tab must not silently replace this tab's account.
    if (!onSessionRefreshed(session)) return false;
    credentials.token = session.accessToken;
    return true;
  })().finally(() => (refreshing = null));
  return refreshing;
}

async function send(request: ApiRequest): Promise<Response> {
  let response = await fetchApi(request);
  if (response.status === 401 && !request.path.startsWith('/auth/')) {
    if (await refreshToken()) response = await fetchApi({ ...request, token: credentials.token, role: credentials.role });
    if (response.status === 401) onSessionExpired();
  }
  if (!response.ok) throw await toApiError(response);
  return response;
}

async function call<T>(method: ApiRequest['method'], path: string, query: Query = {}, body?: unknown): Promise<T> {
  const cleaned: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== null && value !== undefined && value !== '') cleaned[key] = String(value);
  }
  const response = await send({ method, path, query: cleaned, body, token: credentials.token, role: credentials.role });
  if (response.status === 204) return undefined as T;
  if (response.headers.get('Content-Type')?.includes('application/json')) return (await response.json()) as T;
  return (await response.blob()) as T;
}

export const api = {
  get: <T>(path: string, query?: Query) => call<T>('GET', path, query),
  post: <T = void>(path: string, body?: unknown) => call<T>('POST', path, {}, body),
  put: <T = void>(path: string, body?: unknown) => call<T>('PUT', path, {}, body),
  patch: <T = void>(path: string, body?: unknown) => call<T>('PATCH', path, {}, body),
  delete: <T = void>(path: string) => call<T>('DELETE', path),
};

/** Files need the Authorization header, so a plain link is not enough. An error stays an error and is not saved as a file. */
export async function downloadFile(path: string, fileName: string, query: Query = {}) {
  const cleaned: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== null && value !== undefined && value !== '') cleaned[key] = String(value);
  }
  const response = await send({ method: 'GET', path, query: cleaned, token: credentials.token, role: credentials.role });
  const blob = await response.blob();
  const named = /filename\*=UTF-8''([^;]+)/i.exec(response.headers.get('Content-Disposition') ?? '');
  fileName = fileName || (named ? decodeURIComponent(named[1]!) : 'download');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
