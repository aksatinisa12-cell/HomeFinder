import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Heart,
  LogOut,
  MapPin,
  MessageSquareText,
  Phone,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageRoute } from '../components/Navbar';
import { FavoriteItem, Inquiry, SiteVisit, User } from '../types';
import { apiFetch } from '../utils/api';
import { formatTanggalIndonesia } from '../utils/format';

const BANGKA_AREAS = [
  'Pangkalpinang',
  'Sungailiat',
  'Merawang',
  'Balunijuk',
  'Pagarawan',
] as const;

const HOME_TYPES = ['Semua Tipe', 'Tipe 36', 'Tipe 45', 'Tipe 60'] as const;
const BUDGETS = ['< Rp 200 Juta', 'Rp 200 – 350 Juta', '> Rp 350 Juta'] as const;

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

interface ProfilePreferences {
  domicile: string;
  homeType: string;
  budget: string;
  criteria: string;
}

const EMPTY_PREFERENCES: ProfilePreferences = {
  domicile: '',
  homeType: 'Semua Tipe',
  budget: '',
  criteria: '',
};

function preferencesStorageKey(userId: number): string {
  return `homefinder_profile_preferences_${userId}`;
}

function readPreferences(userId: number): ProfilePreferences {
  try {
    const stored = localStorage.getItem(preferencesStorageKey(userId));
    if (!stored) return EMPTY_PREFERENCES;
    const parsed: Partial<ProfilePreferences> = JSON.parse(stored);
    return {
      domicile: BANGKA_AREAS.includes(parsed.domicile as (typeof BANGKA_AREAS)[number])
        ? parsed.domicile!
        : '',
      homeType: HOME_TYPES.includes(parsed.homeType as (typeof HOME_TYPES)[number])
        ? parsed.homeType!
        : 'Semua Tipe',
      budget: BUDGETS.includes(parsed.budget as (typeof BUDGETS)[number]) ? parsed.budget! : '',
      criteria: typeof parsed.criteria === 'string' ? parsed.criteria : '',
    };
  } catch {
    return EMPTY_PREFERENCES;
  }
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
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [siteVisits, setSiteVisits] = useState<SiteVisit[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activityError, setActivityError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [profileError, setProfileError] = useState('');
  const [displayName, setDisplayName] = useState(user?.full_name ?? '');
  const [preferences, setPreferences] = useState<ProfilePreferences>(EMPTY_PREFERENCES);

  const loadProfile = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setLoadError('');
    setActivityError('');

    try {
      const response = await apiFetch<ProfileResponse>(`/api/users/${userId}`);
      setProfile(response.user);
      setSummary({
        favorites: Number(response.summary?.favorites ?? 0),
        inquiries: Number(response.summary?.inquiries ?? 0),
      });
      setDisplayName(response.user.nama);
      setPreferences(readPreferences(userId));

      const [favoritesResult, inquiriesResult, visitsResult] = await Promise.allSettled([
        apiFetch<FavoriteItem[]>('/api/favorites'),
        apiFetch<Inquiry[]>('/api/inquiries'),
        apiFetch<SiteVisit[]>(`/api/site-visits/user/${userId}`),
      ]);
      if (favoritesResult.status === 'fulfilled') {
        setFavorites(favoritesResult.value);
      } else {
        setActivityError('Ringkasan favorit terbaru belum dapat dimuat.');
      }
      if (inquiriesResult.status === 'fulfilled') {
        setInquiries(inquiriesResult.value);
      } else {
        setActivityError((current) =>
          current
            ? `${current} Riwayat inquiry terbaru juga belum dapat dimuat.`
            : 'Riwayat inquiry terbaru belum dapat dimuat.',
        );
      }
      if (visitsResult.status === 'fulfilled') {
        setSiteVisits(visitsResult.value);
      } else {
        setActivityError((current) =>
          current
            ? `${current} Jadwal survei juga belum dapat dimuat.`
            : 'Jadwal survei belum dapat dimuat.',
        );
      }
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
    if (!userId || !profile) return;

    setSavingProfile(true);
    try {
      const response = await apiFetch<UpdateProfileResponse>(`/api/users/${userId}`, {
        method: 'PUT',
        body: JSON.stringify({
          nama: displayName.trim(),
          email: profile.email,
          no_hp: profile.no_hp || '',
        }),
      });
      updateUser(toSessionUser(response.user), response.token);
      setProfile(response.user);
      setDisplayName(response.user.nama);

      try {
        localStorage.setItem(preferencesStorageKey(userId), JSON.stringify(preferences));
      } catch {
        setProfileError('Nama tampilan tersimpan, tetapi preferensi tidak dapat disimpan di browser ini.');
        return;
      }
      setProfileMessage('Preferensi profil berhasil disimpan');
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Gagal menyimpan preferensi profil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const updatePreference = <K extends keyof ProfilePreferences>(
    key: K,
    value: ProfilePreferences[K],
  ) => {
    setPreferences((current) => ({ ...current, [key]: value }));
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
  const latestFavorite = favorites[0];
  const latestInquiry = inquiries[0];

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
          Atur preferensi hunian dan lihat aktivitas terbaru akun Anda.
        </p>
      </header>

      {loadError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
        >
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
                  Pencari Hunian
                </span>
              </div>
            </div>

            <div className="mt-6 space-y-3 border-t border-[#E6D5C3] pt-5 text-sm text-[#4A3025]/80">
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-[#8B634B]" />
                {profile?.no_hp || user?.phone || preferences.domicile || 'Nomor HP atau domisili belum diisi'}
              </p>
              <p className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2D6A4F]" />
                Akun aktif
              </p>
            </div>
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
              <h2 className="font-display text-xl font-bold text-[#4A3025]">Profil &amp; Preferensi Hunian</h2>
              <p className="mt-1 text-sm text-[#4A3025]/65">
                Preferensi disimpan untuk akun Anda di browser ini; nama tampilan tersinkron ke akun HomeFinder.
              </p>
            </div>

            {profileError && (
              <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                {profileError}
              </p>
            )}
            {profileMessage && (
              <p role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
                {profileMessage}
              </p>
            )}

            <form onSubmit={handleProfileSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="profile-display-name" className="text-sm font-semibold text-[#4A3025]">
                  Nama Tampilan
                </label>
                <input
                  id="profile-display-name"
                  required
                  maxLength={255}
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  autoComplete="name"
                  className="w-full rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 px-3.5 py-2.5 text-sm outline-none transition focus:border-[#8B634B]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="profile-domicile" className="text-sm font-semibold text-[#4A3025]">
                  Domisili / Wilayah Favorit
                </label>
                <select
                  id="profile-domicile"
                  value={preferences.domicile}
                  onChange={(event) => updatePreference('domicile', event.target.value)}
                  className="w-full rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 px-3.5 py-2.5 text-sm outline-none transition focus:border-[#8B634B]"
                >
                  <option value="">Pilih wilayah di Pulau Bangka</option>
                  {BANGKA_AREAS.map((area) => <option key={area} value={area}>{area}</option>)}
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="profile-home-type" className="text-sm font-semibold text-[#4A3025]">
                    Tipe Rumah yang Dicari
                  </label>
                  <select
                    id="profile-home-type"
                    value={preferences.homeType}
                    onChange={(event) => updatePreference('homeType', event.target.value)}
                    className="w-full rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 px-3.5 py-2.5 text-sm outline-none transition focus:border-[#8B634B]"
                  >
                    {HOME_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="profile-budget" className="text-sm font-semibold text-[#4A3025]">
                    Estimasi Anggaran
                  </label>
                  <select
                    id="profile-budget"
                    value={preferences.budget}
                    onChange={(event) => updatePreference('budget', event.target.value)}
                    className="w-full rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 px-3.5 py-2.5 text-sm outline-none transition focus:border-[#8B634B]"
                  >
                    <option value="">Pilih rentang anggaran</option>
                    {BUDGETS.map((budget) => <option key={budget} value={budget}>{budget}</option>)}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="profile-criteria" className="text-sm font-semibold text-[#4A3025]">
                  Catatan / Kriteria Tambahan
                </label>
                <textarea
                  id="profile-criteria"
                  rows={3}
                  maxLength={1000}
                  value={preferences.criteria}
                  onChange={(event) => updatePreference('criteria', event.target.value)}
                  placeholder="Contoh: Dekat kampus/fasilitas umum, akses jalan lebar"
                  className="w-full resize-y rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 px-3.5 py-2.5 text-sm outline-none transition focus:border-[#8B634B]"
                />
              </div>

              <button
                type="submit"
                disabled={savingProfile || !profile}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#8B634B] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A3025] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {savingProfile ? 'Menyimpan…' : 'Simpan Perubahan'}
              </button>
            </form>
          </section>

          <section className="rounded-2xl border border-[#E6D5C3] bg-white p-6 shadow-sm sm:p-7">
            <div className="mb-5">
              <h2 className="font-display text-xl font-bold text-[#4A3025]">Aktivitas &amp; Pintasan Cepat</h2>
              <p className="mt-1 text-sm text-[#4A3025]/65">Aktivitas terakhir dan halaman yang sering Anda kunjungi.</p>
            </div>

            {activityError && (
              <p role="status" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                {activityError}
              </p>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#E6D5C3] bg-[#F5EFE6]/45 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#4A3025]">
                  <Heart className="h-4 w-4 text-[#8B634B]" />
                  Favorit terbaru
                </div>
                <p className="mt-2 truncate text-sm font-medium text-[#4A3025]">
                  {latestFavorite?.estate?.name || 'Belum ada perumahan favorit'}
                </p>
                <p className="mt-1 text-xs text-[#4A3025]/60">
                  {latestFavorite ? formatTanggalIndonesia(latestFavorite.created_at) : `${summary.favorites} perumahan tersimpan`}
                </p>
              </div>

              <div className="rounded-xl border border-[#E6D5C3] bg-[#F5EFE6]/45 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#4A3025]">
                  <MessageSquareText className="h-4 w-4 text-[#8B634B]" />
                  Inquiry terakhir
                </div>
                <p className="mt-2 truncate text-sm font-medium text-[#4A3025]">
                  {latestInquiry?.estate_name || 'Belum ada inquiry'}
                </p>
                <p className="mt-1 text-xs text-[#4A3025]/60">
                  {latestInquiry
                    ? `${latestInquiry.status} · ${formatTanggalIndonesia(latestInquiry.created_at)}`
                    : `${summary.inquiries} inquiry terkirim`}
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-[#E6D5C3] bg-white p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-[#4A3025]">
                  <MapPin className="h-4 w-4 text-[#8B634B]" />
                  Jadwal Survei Lokasi Saya
                </h3>
                <span className="text-xs text-[#4A3025]/55">{siteVisits.length} jadwal</span>
              </div>
              {siteVisits.length === 0 ? (
                <p className="text-sm text-[#4A3025]/65">Belum ada jadwal survei lokasi yang diajukan.</p>
              ) : (
                <ul className="space-y-3">
                  {siteVisits.slice(0, 4).map((visit) => (
                    <li key={visit.id} className="rounded-lg bg-[#F5EFE6]/55 p-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#4A3025]">
                            {visit.nama_perumahan}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-xs text-[#4A3025]/65">
                            {visit.alamat || 'Alamat belum tersedia'}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#E6D5C3]/70 px-2.5 py-1 text-[11px] font-semibold text-[#674B36]">
                          {visit.status}
                        </span>
                      </div>
                      <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#8B634B]">
                        <CalendarDays className="h-3.5 w-3.5" />
                        {formatTanggalIndonesia(visit.tanggal_survei)} · {visit.jam_survei} WIB
                      </p>
                      {visit.catatan && (
                        <p className="mt-1 line-clamp-2 text-xs text-[#4A3025]/60">{visit.catatan}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => onNavigate('peta')}
                className="group inline-flex items-center justify-between rounded-lg bg-[#8B634B] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#4A3025]"
              >
                <span className="flex items-center gap-2"><MapPin className="h-4 w-4" />Jelajah Peta Perumahan</span>
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('favorit')}
                className="group inline-flex items-center justify-between rounded-lg border border-[#8B634B]/50 bg-white px-4 py-3 text-sm font-semibold text-[#6A4332] transition hover:bg-[#F5EFE6]"
              >
                <span className="flex items-center gap-2"><Heart className="h-4 w-4" />Perumahan Favorit</span>
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
              </button>
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}
