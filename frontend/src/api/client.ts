function resolveApiBase(): string {
  const configured = (
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_API_URL ||
    ''
  ).trim();

  if (!configured) {
    return '/api';
  }

  const trimmed = configured.replace(/\/+$/, '');
  if (/^https?:\/\/[^/]+$/i.test(trimmed)) {
    return `${trimmed}/api`;
  }
  return trimmed;
}

const API_BASE = resolveApiBase();

const TOKEN_STORAGE_KEY = 'td_shop_manager_token';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(message: string, status: number, code = 'API_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      payload?.error?.message ||
      payload?.message ||
      (response.status === 405
        ? 'API server unreachable (HTTP 405). Configure VITE_API_BASE_URL / Node.js backend routing.'
        : `Request failed (${response.status})`);
    const code = payload?.error?.code || 'API_ERROR';
    if (response.status === 401 && path !== '/auth/login') {
      setStoredToken(null);
      window.dispatchEvent(new Event('auth:unauthorized'));
    }
    throw new ApiError(message, response.status, code);
  }

  return payload.data as T;
}
