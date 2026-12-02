import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, LogIn, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { User } from '../types';

interface AuthPageProps {
  initialMode: 'masuk' | 'daftar';
  onSuccess: (user: User) => void;
  onSwitchMode: (mode: 'masuk' | 'daftar') => void;
}

export function AuthPage({ initialMode, onSuccess, onSwitchMode }: AuthPageProps) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'masuk' | 'daftar'>(initialMode);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setMode(initialMode);
    setError('');
  }, [initialMode]);

  const handleModeChange = (nextMode: 'masuk' | 'daftar') => {
    setMode(nextMode);
    setError('');
    onSwitchMode(nextMode);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (mode === 'masuk') {
        const loggedUser = await login(email, password);
        onSuccess(loggedUser);
      } else {
        if (!fullName.trim() || !email.trim() || !password || !phone.trim()) {
          throw new Error('Semua kolom pendaftaran wajib diisi lengkap.');
        }
        const registeredUser = await register({
          full_name: fullName,
          email,
          password,
          phone,
        });
        onSuccess(registeredUser);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses akun.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillCredential = (demoEmail: string, demoPass: string) => {
    setMode('masuk');
    onSwitchMode('masuk');
    setEmail(demoEmail);
    setPassword(demoPass);
    setError('');
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12">
      <div className="max-w-lg mx-auto bg-white rounded-2xl border border-[#E6D5C3] overflow-hidden">
        {/* Pengalih Masuk / Daftar */}
        <div className="grid grid-cols-2 border-b border-[#E6D5C3] bg-[#F5EFE6]/60">
          <button
            type="button"
            onClick={() => handleModeChange('masuk')}
            className={`py-4 text-sm font-semibold transition-colors cursor-pointer ${
              mode === 'masuk'
                ? 'bg-white text-[#4A3025] border-b-2 border-[#8B634B]'
                : 'text-[#4A3025]/65 hover:text-[#4A3025]'
            }`}
          >
            Masuk Akun
          </button>
          <button
            type="button"
            onClick={() => handleModeChange('daftar')}
            className={`py-4 text-sm font-semibold transition-colors cursor-pointer ${
              mode === 'daftar'
                ? 'bg-white text-[#4A3025] border-b-2 border-[#8B634B]'
                : 'text-[#4A3025]/65 hover:text-[#4A3025]'
            }`}
          >
            Pendaftaran Baru
          </button>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#4A3025]">
              {mode === 'masuk' ? 'Masuk ke HomeFinder' : 'Daftar Akun Pengguna'}
            </h1>
            <p className="text-sm text-[#4A3025]/75">
              {mode === 'masuk'
                ? 'Silakan masuk menggunakan alamat email dan kata sandi Anda sebagai Pengguna maupun Admin.'
                : 'Buat akun baru untuk menyimpan perumahan favorit dan mengirim pertanyaan kepada pengembang.'}
            </p>
          </div>

          {error && (
            <div role="alert" className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'daftar' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-nama" className="block text-xs font-semibold text-[#4A3025]">
                  Nama Lengkap
                </label>
                <input
                  id="auth-nama"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Masukkan nama lengkap Anda"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 text-[#4A3025] focus:outline-none focus:border-[#8B634B]"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="block text-xs font-semibold text-[#4A3025]">
                Alamat Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@contoh.id"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 text-[#4A3025] focus:outline-none focus:border-[#8B634B]"
              />
            </div>

            {mode === 'daftar' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-telepon" className="block text-xs font-semibold text-[#4A3025]">
                  Nomor Telepon
                </label>
                <input
                  id="auth-telepon"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 text-[#4A3025] tabular-nums focus:outline-none focus:border-[#8B634B]"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-sandi" className="block text-xs font-semibold text-[#4A3025]">
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="auth-sandi"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 text-[#4A3025] focus:outline-none focus:border-[#8B634B]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8B634B] hover:text-[#4A3025] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold bg-[#8B634B] text-white rounded-lg hover:bg-[#4A3025] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {mode === 'masuk' ? (
                <>
                  <LogIn className="w-4 h-4" />
                  {submitting ? 'Memproses...' : 'Masuk'}
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  {submitting ? 'Mendaftarkan...' : 'Daftar'}
                </>
              )}
            </button>
          </form>

          {/* Akses Cepat Peran Admin dan Pengguna */}
          {mode === 'masuk' && (
            <div className="pt-5 border-t border-[#E6D5C3]/80 space-y-2.5">
              <p className="text-xs font-medium text-[#4A3025]/70">
                Gunakan akun bawaan untuk menguji peran Admin atau Pengguna:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => fillCredential('budi@homefinder.id', 'user123')}
                  className="text-left p-3 rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/50 hover:bg-[#E6D5C3]/60 transition-colors cursor-pointer"
                >
                  <p className="text-xs font-semibold text-[#4A3025]">Masuk sebagai Pengguna</p>
                  <p className="text-xs text-[#8B634B] mt-0.5 truncate">budi@homefinder.id</p>
                </button>
                <button
                  type="button"
                  onClick={() => fillCredential('admin@homefinder.id', 'admin123')}
                  className="text-left p-3 rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/50 hover:bg-[#E6D5C3]/60 transition-colors cursor-pointer"
                >
                  <p className="text-xs font-semibold text-[#4A3025]">Masuk sebagai Admin</p>
                  <p className="text-xs text-[#8B634B] mt-0.5 truncate">admin@homefinder.id</p>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
