const TOKEN_KEY = 'homefinder_auth_token';

export class ApiError extends Error {
  status?: number;
  isUnreachable: boolean;

  constructor(message: string, status?: number, isUnreachable = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.isUnreachable = isUnreachable;
  }
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Abaikan jika penyimpanan lokal dibatasi
  }
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      credentials: 'include',
    });
  } catch {
    throw new ApiError('Server backend belum dapat dihubungi.', undefined, true);
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    if (response.ok) {
      throw new ApiError(
        `Server mengembalikan respons bukan JSON (HTTP ${response.status}). Periksa konfigurasi API.`,
        response.status,
        true,
      );
    }
    data = null;
  }

  if (!response.ok) {
    const errMsg =
      typeof data === 'object' &&
      data !== null &&
      'error' in data &&
      typeof data.error === 'string' &&
      data.error.trim().length > 0
        ? data.error
        : typeof data === 'object' &&
            data !== null &&
            'message' in data &&
            typeof data.message === 'string' &&
            data.message.trim().length > 0
          ? data.message
          : `Terjadi kesalahan saat memproses permintaan (HTTP ${response.status}).`;

    const isProxyOrGatewayError =
      response.status === 502 ||
      response.status === 503 ||
      response.status === 504 ||
      (response.status >= 500 && data === null);

    throw new ApiError(errMsg, response.status, isProxyOrGatewayError);
  }

  return data as T;
}
