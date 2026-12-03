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

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiFetch<{ user: ApiUser }>('/api/auth/me');
      setUser(normalizeApiUser(res.user));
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
      const res = await apiFetch<{ token: string; user: ApiUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setStoredToken(res.token);
      const publicUser = normalizeApiUser(res.user);
      setUser(publicUser);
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
      const res = await apiFetch<{ token: string; user: ApiUser }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setStoredToken(res.token);
      const publicUser = normalizeApiUser(res.user);
      setUser(publicUser);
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
