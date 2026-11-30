const TOKEN_KEY = 'homefinder_auth_token';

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

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    if (response.ok) {
      throw new Error(
        `Server mengembalikan respons bukan JSON (HTTP ${response.status}). Periksa konfigurasi API.`,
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
        : `Terjadi kesalahan saat memproses permintaan (HTTP ${response.status}).`;
    throw new Error(errMsg);
  }

  return data as T;
}
