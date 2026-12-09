import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  Heart,
  MapPinned,
  MessageSquareText,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { User } from '../types';

interface WelcomePageProps {
  onAuthenticated: (user: User) => void;
  onBrowseAsGuest: () => void;
  onOpenDeveloperPortal: () => void;
}

const bangkaCities = [
  'Pangkalpinang',
  'Sungailiat',
  'Merawang',
  'Balunijuk',
  'Pagarawan',
];

export function WelcomePage({ onAuthenticated, onBrowseAsGuest, onOpenDeveloperPortal }: WelcomePageProps) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'masuk' | 'daftar'>('masuk');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleModeChange = (nextMode: 'masuk' | 'daftar') => {
    setMode(nextMode);
    setError('');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      let authenticatedUser: User;
      if (mode === 'masuk') {
        authenticatedUser = await login(email.trim(), password);
      } else {
        if (!fullName.trim() || !email.trim() || !phone.trim() || !password) {
          throw new Error('Semua kolom pendaftaran wajib diisi lengkap.');
        }
        authenticatedUser = await register({
          full_name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
        });
      }
      onAuthenticated(authenticatedUser);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Gagal memproses akun.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F5EFE6] px-4 py-6 sm:px-6 lg:py-10">
      <div className="mx-auto grid min-h-[calc(100vh-3rem)] max-w-[1180px] grid-cols-1 overflow-hidden rounded-[28px] border border-[#E6D5C3] bg-white shadow-[0_24px_70px_rgba(74,48,37,0.10)] lg:min-h-[min(820px,calc(100vh-5rem))] lg:grid-cols-[1.08fr_0.92fr]">
        <section className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#4A3025] via-[#674B36] to-[#8B634B] px-6 py-8 text-white sm:px-10 sm:py-10 lg:px-12 lg:py-12">
          <div className="pointer-events-none absolute -right-28 -top-24 h-80 w-80 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -bottom-36 -left-20 h-96 w-96 rounded-full border border-white/10" />

          <div className="relative">
            <div className="inline-flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20">
                <MapPinned className="h-6 w-6" />
              </span>
              <span className="font-display text-2xl font-bold tracking-tight">HomeFinder</span>
            </div>

            <div className="mt-14 max-w-xl space-y-5 lg:mt-20">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#E6D5C3]">
                Hunian lebih dekat, keputusan lebih cerdas
              </p>
              <h1 className="font-display text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl">
                Temukan rumah di Bangka lewat peta.
              </h1>
              <p className="max-w-lg text-sm leading-7 text-white/80 sm:text-base">
                Pencarian perumahan cerdas berbasis peta spasial untuk membantu Anda menjelajahi
                kawasan hunian di seluruh Pulau Bangka.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {bangkaCities.map((city) => (
                  <span
                    key={city}
                    className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/90"
                  >
                    {city}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="relative mt-12 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
                  <MapPinned className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-display text-xl font-bold">113+</p>
                  <p className="text-xs text-white/75">Titik perumahan</p>
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <p className="text-sm font-medium leading-5 text-white/90">Cek poligon area sekitar hunian</p>
              </div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
                  <Heart className="h-5 w-5" />
                </span>
                <p className="text-sm font-medium leading-5 text-white/90">Simpan perumahan favorit</p>
              </div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
                  <MessageSquareText className="h-5 w-5" />
                </span>
                <p className="text-sm font-medium leading-5 text-white/90">Kirim inquiry langsung ke pengembang</p>
              </div>
            </div>
          </div>
        </section>

        <section className="flex items-center justify-center bg-[#FFFEFC] px-5 py-8 sm:px-10 lg:px-12">
          <div className="w-full max-w-md">
            <div className="mb-7">
              <p className="text-sm font-medium text-[#8B634B]">Selamat datang di HomeFinder</p>
              <h2 className="mt-2 font-display text-3xl font-bold text-[#4A3025]">
                {mode === 'masuk' ? 'Masuk ke akun Anda' : 'Buat akun baru'}
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#4A3025]/70">
                {mode === 'masuk'
                  ? 'Lanjutkan menjelajahi rumah dan lokasi pilihan Anda.'
                  : 'Daftar untuk menyimpan favorit dan menghubungi pengembang.'}
              </p>
            </div>

            <div className="mb-6 grid grid-cols-2 rounded-xl bg-[#F5EFE6] p-1">
              <button
                type="button"
                onClick={() => handleModeChange('masuk')}
                aria-pressed={mode === 'masuk'}
                className={`rounded-lg px-4 py-3 text-sm font-semibold transition-colors ${
                  mode === 'masuk' ? 'bg-white text-[#4A3025] shadow-sm' : 'text-[#4A3025]/65 hover:text-[#4A3025]'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('daftar')}
                aria-pressed={mode === 'daftar'}
                className={`rounded-lg px-4 py-3 text-sm font-semibold transition-colors ${
                  mode === 'daftar' ? 'bg-white text-[#4A3025] shadow-sm' : 'text-[#4A3025]/65 hover:text-[#4A3025]'
                }`}
              >
                Daftar Akun Baru
              </button>
            </div>

            {error && (
              <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'daftar' && (
                <>
                  <div className="space-y-1.5">
                    <label htmlFor="welcome-name" className="block text-xs font-semibold text-[#4A3025]">Nama Lengkap</label>
                    <input
                      id="welcome-name"
                      type="text"
                      autoComplete="name"
                      required
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      placeholder="Masukkan nama lengkap"
                      className="w-full rounded-xl border border-[#E6D5C3] bg-white px-4 py-3 text-sm text-[#4A3025] outline-none transition focus:border-[#8B634B] focus:ring-2 focus:ring-[#8B634B]/10"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="welcome-phone" className="block text-xs font-semibold text-[#4A3025]">Nomor Telepon</label>
                    <input
                      id="welcome-phone"
                      type="tel"
                      autoComplete="tel"
                      required
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      placeholder="Contoh: 081234567890"
                      className="w-full rounded-xl border border-[#E6D5C3] bg-white px-4 py-3 text-sm text-[#4A3025] outline-none transition focus:border-[#8B634B] focus:ring-2 focus:ring-[#8B634B]/10"
                    />
                  </div>
                </>
              )}

              <div className="space-y-1.5">
                <label htmlFor="welcome-email" className="block text-xs font-semibold text-[#4A3025]">Alamat Email</label>
                <input
                  id="welcome-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="nama@contoh.id"
                  className="w-full rounded-xl border border-[#E6D5C3] bg-white px-4 py-3 text-sm text-[#4A3025] outline-none transition focus:border-[#8B634B] focus:ring-2 focus:ring-[#8B634B]/10"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="welcome-password" className="block text-xs font-semibold text-[#4A3025]">Kata Sandi</label>
                <div className="relative">
                  <input
                    id="welcome-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'masuk' ? 'current-password' : 'new-password'}
                    minLength={6}
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={mode === 'masuk' ? 'Masukkan kata sandi' : 'Minimal 6 karakter'}
                    className="w-full rounded-xl border border-[#E6D5C3] bg-white py-3 pl-4 pr-12 text-sm text-[#4A3025] outline-none transition focus:border-[#8B634B] focus:ring-2 focus:ring-[#8B634B]/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((shown) => !shown)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-[#8B634B] transition hover:text-[#4A3025]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#8B634B] px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#4A3025] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? 'Memproses…' : mode === 'masuk' ? 'Masuk' : 'Daftar Sekarang'}
                {mode === 'masuk' ? <ArrowRight className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
              </button>
              {submitting && <p role="status" className="text-center text-xs text-[#8B634B]">Menghubungkan ke HomeFinder…</p>}
            </form>

            <div className="mt-7 border-t border-[#E6D5C3] pt-5 text-center">
              <button
                type="button"
                onClick={onBrowseAsGuest}
                className="text-xs font-medium text-[#8B634B] transition hover:text-[#4A3025]"
              >
                Lihat dulu sebagai Tamu
              </button>
              <span className="mx-2 text-[#D8C1AC]">·</span>
              <button
                type="button"
                onClick={onOpenDeveloperPortal}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#8B634B] transition hover:text-[#4A3025]"
              >
                <Building2 className="h-3.5 w-3.5" />
                Portal Mitra Pengembang
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
