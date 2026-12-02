import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User } from '../types';
import { ApiError, apiFetch, getStoredToken, setStoredToken } from '../utils/api';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    full_name: string;
    email: string;
    password: string;
    phone: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const LOCAL_USERS_KEY = 'homefinder_local_users';
const LOCAL_TOKEN_PREFIX = 'hf-local-';

interface StoredLocalUser extends User {
  password: string;
}

function getLocalUsers(): StoredLocalUser[] {
  const defaults: StoredLocalUser[] = [
    {
      id: 1,
      full_name: 'Administrator HomeFinder',
      email: 'admin@homefinder.id',
      phone: '0812-3456-7890',
      role: 'admin',
      password: 'admin123',
      created_at: new Date().toISOString(),
    },
    {
      id: 2,
      full_name: 'Budi Santoso',
      email: 'budi@homefinder.id',
      phone: '0813-9876-5432',
      role: 'pengguna',
      password: 'user123',
      created_at: new Date().toISOString(),
    },
  ];
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    if (!raw) {
      localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(defaults));
      return defaults;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : defaults;
  } catch {
    return defaults;
  }
}

function saveLocalUsers(users: StoredLocalUser[]) {
  try {
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
  } catch {
    // Abaikan jika penyimpanan lokal dibatasi
  }
}

function toPublicLocalUser(record: StoredLocalUser): User {
  return {
    id: record.id,
    full_name: record.full_name,
    email: record.email,
    phone: record.phone,
    role: record.role,
    created_at: record.created_at,
  };
}

function isUnreachableError(error: unknown): boolean {
  return error instanceof ApiError && error.isUnreachable;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (token && token.startsWith(LOCAL_TOKEN_PREFIX)) {
      const localId = Number(token.slice(LOCAL_TOKEN_PREFIX.length));
      const matched = getLocalUsers().find((item) => item.id === localId);
      setUser(matched ? toPublicLocalUser(matched) : null);
      if (!matched) setStoredToken(null);
      setLoading(false);
      return;
    }
    if (!token) {
      try {
        const res = await apiFetch<{ user: User }>('/api/auth/me');
        setUser(res.user);
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
      return;
    }
    try {
      const res = await apiFetch<{ user: User }>('/api/auth/me');
      setUser(res.user);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string): Promise<User> => {
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setStoredToken(res.token);
      setUser(res.user);
      return res.user;
    } catch (error) {
      if (!isUnreachableError(error)) {
        throw error;
      }
      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail || !password) {
        throw new Error('Alamat email dan kata sandi wajib diisi.');
      }
      const matched = getLocalUsers().find(
        (item) => item.email.toLowerCase() === normalizedEmail && item.password === password,
      );
      if (!matched) {
        throw new Error('Alamat email atau kata sandi tidak sesuai.');
      }
      const publicUser = toPublicLocalUser(matched);
      setStoredToken(`${LOCAL_TOKEN_PREFIX}${publicUser.id}`);
      setUser(publicUser);
      return publicUser;
    }
  };

  const register = async (payload: {
    full_name: string;
    email: string;
    password: string;
    phone: string;
  }): Promise<User> => {
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setStoredToken(res.token);
      setUser(res.user);
      return res.user;
    } catch (error) {
      if (!isUnreachableError(error)) {
        throw error;
      }
      const fullName = payload.full_name.trim();
      const normalizedEmail = payload.email.trim().toLowerCase();
      const phone = payload.phone.trim();
      if (!fullName || !normalizedEmail || !payload.password || !phone) {
        throw new Error('Semua kolom pendaftaran wajib diisi lengkap.');
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        throw new Error('Format alamat email tidak valid.');
      }
      if (payload.password.length < 6) {
        throw new Error('Kata sandi minimal harus terdiri dari 6 karakter.');
      }
      const users = getLocalUsers();
      if (users.some((item) => item.email.toLowerCase() === normalizedEmail)) {
        throw new Error('Alamat email ini sudah terdaftar. Silakan masuk atau gunakan email lain.');
      }
      const nextId = users.reduce((max, item) => Math.max(max, item.id), 0) + 1;
      const newUser: StoredLocalUser = {
        id: nextId,
        full_name: fullName,
        email: normalizedEmail,
        phone,
        role: 'pengguna',
        password: payload.password,
        created_at: new Date().toISOString(),
      };
      saveLocalUsers([...users, newUser]);
      const publicUser = toPublicLocalUser(newUser);
      setStoredToken(`${LOCAL_TOKEN_PREFIX}${publicUser.id}`);
      setUser(publicUser);
      return publicUser;
    }
  };

  const logout = async () => {
    const token = getStoredToken();
    if (!token?.startsWith(LOCAL_TOKEN_PREFIX)) {
      try {
        await apiFetch('/api/auth/logout', { method: 'POST' });
      } catch {
        // Abaikan kegagalan jaringan saat keluar
      }
    }
    setStoredToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return ctx;
}
