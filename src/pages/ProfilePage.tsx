import { FormEvent, useCallback, useEffect, useState } from 'react';
import { ArrowRight, Heart, KeyRound, LogOut, Mail, MessageSquareText, Phone, Save, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../utils/api';
import { User } from '../types';
import { PageRoute } from '../components/Navbar';

interface ApiProfileUser {
  id_user: number;
  nama: string;
  email: string;
  no_hp: string;
  role: string;
}

interface ProfileResponse {
  user: ApiProfileUser;
  summary: {
    favorites: number;
    inquiries: number;
  };
}

interface UpdateProfileResponse {
  message: string;
  token: string;
  user: ApiProfileUser;
}

function toSessionUser(profile: ApiProfileUser): User {
  return {
    id: Number(profile.id_user),
    full_name: profile.nama,
    email: profile.email,
    phone: profile.no_hp || '',
    role: profile.role === 'admin' ? 'admin' : profile.role === 'user' ? 'user' : 'pengguna',
    created_at: '',
  };
}

interface ProfilePageProps {
  onNavigate: (page: PageRoute) => void;
}

export function ProfilePage({ onNavigate }: ProfilePageProps) {
  const { user, updateUser, logout } = useAuth();
  const userId = user?.id;
  const [profile, setProfile] = useState<ApiProfileUser | null>(null);
  const [summary, setSummary] = useState({ favorites: 0, inquiries: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [profileError, setProfileError] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [name, setName] = useState(user?.full_name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const loadProfile = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setLoadError('');
    try {
      const response = await apiFetch<ProfileResponse>(`/api/users/${userId}`);
      setProfile(response.user);
      setSummary({
        favorites: Number(response.summary?.favorites ?? 0),
        inquiries: Number(response.summary?.inquiries ?? 0),
      });
      setName(response.user.nama);
      setEmail(response.user.email);
      setPhone(response.user.no_hp || '');
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Gagal memuat profil pengguna.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleProfileSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProfileMessage('');
    setProfileError('');
    if (!userId) return;

    setSavingProfile(true);
    try {
      const response = await apiFetch<UpdateProfileResponse>(`/api/users/${userId}`, {
        method: 'PUT',
        body: JSON.stringify({ nama: name.trim(), email: email.trim(), no_hp: phone.trim() }),
      });
      const sessionUser = toSessionUser(response.user);
      updateUser(sessionUser, response.token);
      setProfile(response.user);
      setName(response.user.nama);
      setEmail(response.user.email);
      setPhone(response.user.no_hp || '');
      setProfileMessage(response.message || 'Profil berhasil diperbarui.');
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Gagal menyimpan perubahan profil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordMessage('');
    setPasswordError('');
    if (!userId) return;
    if (newPassword !== confirmPassword) {
      setPasswordError('Konfirmasi password baru tidak cocok.');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('Password baru minimal harus terdiri dari 6 karakter.');
      return;
    }

    setSavingPassword(true);
    try {
      const response = await apiFetch<{ message: string }>(`/api/users/${userId}/password`, {
        method: 'PUT',
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      setPasswordMessage(response.message || 'Password berhasil diperbarui.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      setPasswordError(error instanceof Error ? error.message : 'Gagal memperbarui password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    onNavigate('welcome');
  };

  const initials = (profile?.nama || user?.full_name || 'HF')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
  const roleLabel = (profile?.role || user?.role) === 'admin' ? 'Administrator' : 'Pencari Hunian';

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[55vh] max-w-[1200px] items-center justify-center px-4 text-sm text-[#4A3025]/70">
        Memuat profil pengguna…
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-[1200px] space-y-8 px-4 py-10 sm:px-6">
      <header className="space-y-2">
        <p className="text-sm font-semibold text-[#8B634B]">Akun HomeFinder</p>
        <h1 className="font-display text-3xl font-bold text-[#4A3025] sm:text-4xl">Profil Pengguna</h1>
        <p className="max-w-2xl text-sm leading-6 text-[#4A3025]/70">
          Kelola informasi akun, keamanan, dan aktivitas pencarian hunian Anda.
        </p>
      </header>

      {loadError && (
        <div role="alert" className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between">
          <span>{loadError}</span>
          <button type="button" onClick={loadProfile} className="font-semibold underline underline-offset-2">
            Coba lagi
          </button>
        </div>
      )}

      <section className="grid gap-6 lg:grid-cols-[1.05fr_1.95fr]">
        <div className="space-y-5">
          <div className="rounded-2xl border border-[#E6D5C3] bg-white p-6 shadow-sm">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#8B634B] font-display text-xl font-bold text-white">
                {initials || 'HF'}
              </div>
              <div className="min-w-0">
                <h2 className="truncate font-display text-xl font-bold text-[#4A3025]">
                  {profile?.nama || user?.full_name || 'Pengguna HomeFinder'}
                </h2>
                <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#F5EFE6] px-2.5 py-1 text-xs font-semibold text-[#8B634B]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {roleLabel}
                </span>
              </div>
            </div>

            <div className="mt-6 space-y-3 border-t border-[#E6D5C3] pt-5 text-sm text-[#4A3025]/80">
              <p className="flex items-center gap-2 break-all">
                <Mail className="h-4 w-4 shrink-0 text-[#8B634B]" />
                {profile?.email || user?.email}
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-[#8B634B]" />
                {profile?.no_hp || user?.phone || 'Nomor HP belum diisi'}
              </p>
              <p className="flex items-center gap-2">
                <UserRound className="h-4 w-4 shrink-0 text-[#8B634B]" />
                ID pengguna: {profile?.id_user ?? user?.id}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <button
              type="button"
              onClick={() => onNavigate('favorit')}
              className="group flex items-center justify-between rounded-xl border border-[#E6D5C3] bg-white p-4 text-left transition hover:border-[#B89578] hover:shadow-sm"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F5EFE6] text-[#8B634B]">
                  <Heart className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-xs text-[#4A3025]/65">Total Perumahan Favorit</span>
                  <span className="block text-xl font-bold text-[#4A3025]">{summary.favorites}</span>
                </span>
              </span>
              <ArrowRight className="h-4 w-4 text-[#8B634B] transition group-hover:translate-x-1" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('pertanyaan')}
              className="group flex items-center justify-between rounded-xl border border-[#E6D5C3] bg-white p-4 text-left transition hover:border-[#B89578] hover:shadow-sm"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F5EFE6] text-[#8B634B]">
                  <MessageSquareText className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-xs text-[#4A3025]/65">Total Inquiry Terkirim</span>
                  <span className="block text-xl font-bold text-[#4A3025]">{summary.inquiries}</span>
                </span>
              </span>
              <ArrowRight className="h-4 w-4 text-[#8B634B] transition group-hover:translate-x-1" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#8B634B]/40 bg-white px-4 py-3 text-sm font-semibold text-[#6A4332] transition hover:bg-[#F5EFE6]"
          >
            <LogOut className="h-4 w-4" />
            Keluar dari Akun
          </button>
        </div>

        <div className="space-y-6">
          <section className="rounded-2xl border border-[#E6D5C3] bg-white p-6 shadow-sm sm:p-7">
            <div className="mb-5">
              <h2 className="font-display text-xl font-bold text-[#4A3025]">Informasi Akun</h2>
              <p className="mt-1 text-sm text-[#4A3025]/65">Perbarui nama, email, dan nomor HP yang terhubung ke akun.</p>
            </div>

            {profileError && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{profileError}</p>}
            {profileMessage && <p role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">{profileMessage}</p>}

            <form onSubmit={handleProfileSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="profile-name" className="text-sm font-semibold text-[#4A3025]">Nama lengkap</label>
                <input id="profile-name" required maxLength={255} value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" className="w-full rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 px-3.5 py-2.5 text-sm outline-none transition focus:border-[#8B634B]" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="profile-email" className="text-sm font-semibold text-[#4A3025]">Email</label>
                <input id="profile-email" type="email" required maxLength={255} value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" className="w-full rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 px-3.5 py-2.5 text-sm outline-none transition focus:border-[#8B634B]" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="profile-phone" className="text-sm font-semibold text-[#4A3025]">Nomor HP</label>
                <input id="profile-phone" type="tel" required maxLength={32} value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" className="w-full rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 px-3.5 py-2.5 text-sm outline-none transition focus:border-[#8B634B]" />
              </div>
              <button type="submit" disabled={savingProfile || !profile} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#8B634B] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A3025] disabled:cursor-not-allowed disabled:opacity-60">
                <Save className="h-4 w-4" />
                {savingProfile ? 'Menyimpan…' : 'Simpan Perubahan'}
              </button>
            </form>
          </section>

          <section className="rounded-2xl border border-[#E6D5C3] bg-white p-6 shadow-sm sm:p-7">
            <div className="mb-5 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F5EFE6] text-[#8B634B]">
                <KeyRound className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-xl font-bold text-[#4A3025]">Keamanan Akun</h2>
                <p className="text-sm text-[#4A3025]/65">Verifikasi password lama sebelum menggantinya.</p>
              </div>
            </div>

            {passwordError && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{passwordError}</p>}
            {passwordMessage && <p role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">{passwordMessage}</p>}

            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="current-password" className="text-sm font-semibold text-[#4A3025]">Password lama</label>
                <input id="current-password" type="password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" className="w-full rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 px-3.5 py-2.5 text-sm outline-none transition focus:border-[#8B634B]" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="new-password" className="text-sm font-semibold text-[#4A3025]">Password baru</label>
                  <input id="new-password" type="password" required minLength={6} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} autoComplete="new-password" className="w-full rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 px-3.5 py-2.5 text-sm outline-none transition focus:border-[#8B634B]" />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="confirm-password" className="text-sm font-semibold text-[#4A3025]">Konfirmasi password baru</label>
                  <input id="confirm-password" type="password" required minLength={6} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" className="w-full rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 px-3.5 py-2.5 text-sm outline-none transition focus:border-[#8B634B]" />
                </div>
              </div>
              <button type="submit" disabled={savingPassword} className="rounded-lg border border-[#8B634B] px-5 py-2.5 text-sm font-semibold text-[#6A4332] transition hover:bg-[#F5EFE6] disabled:cursor-not-allowed disabled:opacity-60">
                {savingPassword ? 'Memperbarui…' : 'Ganti Password'}
              </button>
            </form>
          </section>
        </div>
      </section>
    </main>
  );
}
