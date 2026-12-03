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
  updateUser: (user: User, token?: string) => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const USER_KEY = 'homefinder_auth_user';

type ApiUser = Partial<User> & {
  id_user?: number;
  nama?: string;
  no_hp?: string;
};

function normalizeApiUser(user: ApiUser): User {
  const rawRole = user.role;
  return {
    id: Number(user.id ?? user.id_user),
    full_name: String(user.full_name ?? user.nama ?? ''),
    email: String(user.email ?? ''),
    phone: String(user.phone ?? user.no_hp ?? ''),
    role: rawRole === 'admin' ? 'admin' : rawRole === 'user' ? 'user' : 'pengguna',
    created_at: String(user.created_at ?? ''),
  };
}

function isUnreachableError(error: unknown): boolean {
  return error instanceof ApiError && error.isUnreachable;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const setAuthUser = useCallback((nextUser: User | null) => {
    setUser(nextUser);
    try {
      if (nextUser) {
        localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
      } else {
        localStorage.removeItem(USER_KEY);
      }
    } catch {
      // Session state remains available in memory when local storage is restricted.
    }
  }, []);

  const updateUser = useCallback((nextUser: User, token?: string) => {
    if (token) setStoredToken(token);
    setAuthUser(nextUser);
  }, [setAuthUser]);

  const refreshUser = useCallback(async () => {
    if (!getStoredToken()) {
      setAuthUser(null);
      setLoading(false);
      return;
    }

    try {
      const res = await apiFetch<{ user: ApiUser }>('/api/auth/me');
      setAuthUser(normalizeApiUser(res.user));
    } catch {
      setStoredToken(null);
      setAuthUser(null);
    } finally {
      setLoading(false);
    }
  }, [setAuthUser]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string): Promise<User> => {
    try {
      const res = await apiFetch<{ token: string; user: ApiUser }>('/api/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setStoredToken(res.token);
      const publicUser = normalizeApiUser(res.user);
      setAuthUser(publicUser);
      return publicUser;
    } catch (error) {
      if (!isUnreachableError(error)) {
        throw error;
      }
      throw new Error('Backend database belum dapat dihubungi. Login memerlukan koneksi ke MySQL.');
    }
  };

  const register = async (payload: {
    full_name: string;
    email: string;
    password: string;
    phone: string;
  }): Promise<User> => {
    try {
      const res = await apiFetch<{ token: string; user: ApiUser }>('/api/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setStoredToken(res.token);
      const publicUser = normalizeApiUser(res.user);
      setAuthUser(publicUser);
      return publicUser;
    } catch (error) {
      if (!isUnreachableError(error)) {
        throw error;
      }
      throw new Error('Backend database belum dapat dihubungi. Pendaftaran memerlukan koneksi ke MySQL.');
    }
  };

  const logout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Local session state is cleared even if the server is unreachable.
    }
    setStoredToken(null);
    setAuthUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, updateUser, logout, refreshUser }}>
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
