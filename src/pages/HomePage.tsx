import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  Heart,
  Mail,
  MapPin,
  MessageSquareText,
  Phone,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { FavoriteItem, HousingEstate, Inquiry, PlatformStats } from '../types';
import { apiFetch } from '../utils/api';
import { EstateCard } from '../components/EstateCard';
import { LocalHousingExplorer } from '../components/LocalHousingExplorer';
import { MortgagePreviewCard } from '../components/MortgagePreviewCard';
import { normalizeBangkaEstates } from '../utils/estateData';
import { PageRoute } from '../components/Navbar';
import { useAuth } from '../context/AuthContext';

interface HomePageProps {
  onNavigate: (page: PageRoute) => void;
  onSearchSubmit: (query: string) => void;
  onViewDetail: (id: number) => void;
}

export function HomePage({ onNavigate, onSearchSubmit, onViewDetail }: HomePageProps) {
  const { user, loading: authLoading } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [stats, setStats] = useState<PlatformStats>({ estates: 6, developers: 4, units: 13, facilities: 16 });
  const [featured, setFeatured] = useState<HousingEstate[]>([]);
  const [loading, setLoading] = useState(true);
  const [accountCounts, setAccountCounts] = useState({ favorites: 0, inquiries: 0 });
  const [accountCountsLoading, setAccountCountsLoading] = useState(false);
  const [accountCountsError, setAccountCountsError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<PlatformStats>('/api/stats'),
      apiFetch<unknown>('/api/estates?region=bangka&limit=6'),
    ])
      .then(([statsData, estatesPayload]) => {
        if (!active) return;
        setStats(statsData);
        setFeatured(normalizeBangkaEstates(estatesPayload).slice(0, 6));
      })
      .catch(() => {
        // Biarkan nilai bawaan jika gagal memuat
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!user) {
      setAccountCounts({ favorites: 0, inquiries: 0 });
      setAccountCountsLoading(false);
      setAccountCountsError('');
      return () => {
        active = false;
      };
    }

    setAccountCountsLoading(true);
    setAccountCountsError('');
    Promise.all([
      apiFetch<FavoriteItem[]>('/api/favorites'),
      apiFetch<Inquiry[]>('/api/inquiries'),
    ])
      .then(([favorites, inquiries]) => {
        if (!active) return;
        setAccountCounts({ favorites: favorites.length, inquiries: inquiries.length });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setAccountCountsError(
          error instanceof Error ? error.message : 'Ringkasan akun belum dapat dimuat.',
        );
      })
      .finally(() => {
        if (active) setAccountCountsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit(searchQuery);
  };

  const mortgagePreviewEstate =
    featured.find((estate) => estate.units?.some((unit) => unit.price > 0)) ??
    featured.find((estate) => Number.isFinite(estate.min_price));

  return (
    <div>
      {/* Bagian Hero */}
      <section className="bg-[#F5EFE6] border-b border-[#E6D5C3]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <div className="space-y-4">
                <p className="text-sm font-medium text-[#8B634B]">
                  Sistem Informasi Geospasial Perumahan
                </p>
                <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-bold text-[#4A3025] leading-[1.12] tracking-tight text-balance">
                  Temukan Hunian Ideal di Pulau Bangka
                </h1>
                <p className="text-base text-[#4A3025]/80 max-w-xl leading-relaxed">
                  Jelajahi 113+ perumahan di Pangkalpinang, Sungailiat, Merawang, Balunijuk, dan Pagarawan. Bandingkan lokasi, tipe unit, harga, serta fasilitas sebelum menghubungi pengembang.
                </p>
              </div>

              <div className="inline-flex w-fit items-center gap-3 rounded-xl border border-[#E6D5C3] bg-white px-4 py-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5EFE6] text-[#8B634B]">
                  <MapPin className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-display text-xl font-bold leading-tight text-[#4A3025]">
                    {Math.max(stats.estates, 113)}+
                  </p>
                  <p className="text-xs text-[#4A3025]/70">Perumahan Terdaftar di Pulau Bangka</p>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="bg-white p-2 rounded-xl border border-[#E6D5C3] flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1 flex items-center">
                  <Search className="w-4 h-4 text-[#8B634B] absolute left-3.5 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama perumahan, kota, atau lokasi..."
                    aria-label="Kolom pencarian perumahan"
                    className="w-full pl-10 pr-4 py-3 text-sm text-[#4A3025] placeholder:text-[#4A3025]/45 bg-transparent focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 py-3 text-sm font-semibold bg-[#8B634B] text-white rounded-lg hover:bg-[#4A3025] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Cari Sekarang
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-6 pt-1 text-sm text-[#4A3025]/75">
                <button
                  type="button"
                  onClick={() => onNavigate('peta')}
                  className="inline-flex items-center gap-2 font-medium text-[#8B634B] hover:text-[#4A3025] transition-colors cursor-pointer"
                >
                  <MapPin className="w-4 h-4" />
                  Jelajahi Peta Perumahan
                </button>
                <span aria-hidden="true" className="text-[#B89578]">·</span>
                <button
                  type="button"
                  onClick={() => onNavigate('cari')}
                  className="inline-flex items-center gap-2 font-medium text-[#4A3025] hover:text-[#8B634B] transition-colors cursor-pointer"
                >
                  Lihat Seluruh Katalog
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              {authLoading ? (
                <div className="flex min-h-[360px] items-center justify-center rounded-2xl border border-[#E6D5C3] bg-white p-8 text-center text-sm text-[#4A3025]/70">
                  Memeriksa sesi akun…
                </div>
              ) : user ? (
                <section className="h-full min-h-[360px] rounded-2xl border border-[#E6D5C3] bg-white p-6 sm:p-8">
                  <div className="flex items-start gap-3">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F5EFE6] text-[#8B634B]">
                      <ShieldCheck className="h-6 w-6" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#8B634B]">
                        Ringkasan Akun · {user.role === 'admin' ? 'Administrator' : 'Pengguna'}
                      </p>
                      <h2 className="mt-1 truncate font-display text-2xl font-bold text-[#4A3025]">
                        Halo, {user.full_name}
                      </h2>
                      <p className="mt-1 truncate text-sm text-[#4A3025]/70">{user.email}</p>
                    </div>
                  </div>

                  <div className="mt-6 grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-[#E6D5C3] bg-[#F5EFE6]/55 p-4">
                      <div className="flex items-center gap-2 text-xs font-medium text-[#8B634B]">
                        <Heart className="h-4 w-4" />
                        Favorit Saya
                      </div>
                      <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#4A3025]">
                        {accountCountsLoading ? '…' : accountCounts.favorites}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E6D5C3] bg-[#F5EFE6]/55 p-4">
                      <div className="flex items-center gap-2 text-xs font-medium text-[#8B634B]">
                        <MessageSquareText className="h-4 w-4" />
                        Inquiry
                      </div>
                      <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#4A3025]">
                        {accountCountsLoading ? '…' : accountCounts.inquiries}
                      </p>
                    </div>
                  </div>

                  {accountCountsError && (
                    <p role="alert" className="mt-3 text-xs text-red-700">{accountCountsError}</p>
                  )}

                  <div className="mt-6 grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => onNavigate('peta')}
                      className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#8B634B] px-3 py-2.5 text-sm font-semibold text-[#8B634B] transition-colors hover:bg-[#F5EFE6]"
                    >
                      <MapPin className="h-4 w-4" />
                      Peta Perumahan
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('favorit')}
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#8B634B] px-3 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#4A3025]"
                    >
                      <Heart className="h-4 w-4" />
                      Favorit Saya
                    </button>
                  </div>
                </section>
              ) : (
                <section className="flex h-full min-h-[360px] flex-col justify-between rounded-2xl border border-[#E6D5C3] bg-white p-6 sm:p-8">
                  <div>
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F5EFE6] text-[#8B634B]">
                      <MapPin className="h-6 w-6" />
                    </span>
                    <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-[#8B634B]">
                      Jelajahi sebagai tamu
                    </p>
                    <h2 className="mt-2 font-display text-2xl font-bold text-[#4A3025]">
                      Mulai dari area yang Anda kenal
                    </h2>
                    <p className="mt-2 text-sm leading-6 text-[#4A3025]/70">
                      Lihat lokasi perumahan, bandingkan tipe unit, dan jelajahi peta Pulau Bangka tanpa perlu masuk.
                    </p>
                  </div>
                  <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => onNavigate('peta')}
                      className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#8B634B] px-4 py-3 text-sm font-semibold text-[#8B634B] transition-colors hover:bg-[#F5EFE6]"
                    >
                      <MapPin className="h-4 w-4" />
                      Buka Peta
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('welcome')}
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#8B634B] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#4A3025]"
                    >
                      Masuk atau Daftar
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </section>
              )}
            </div>
          </div>

          {/* Baris Statistik 4 Kolom */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-[#E6D5C3] px-5 py-4">
              <p className="text-xs text-[#4A3025]/65">Jumlah Perumahan</p>
              <p className="font-display text-3xl font-bold text-[#8B634B] mt-1 tabular-nums">{stats.estates}</p>
            </div>
            <div className="bg-white rounded-xl border border-[#E6D5C3] px-5 py-4">
              <p className="text-xs text-[#4A3025]/65">Jumlah Pengembang</p>
              <p className="font-display text-3xl font-bold text-[#8B634B] mt-1 tabular-nums">{stats.developers}</p>
            </div>
            <div className="bg-white rounded-xl border border-[#E6D5C3] px-5 py-4">
              <p className="text-xs text-[#4A3025]/65">Jumlah Unit Rumah</p>
              <p className="font-display text-3xl font-bold text-[#8B634B] mt-1 tabular-nums">{stats.units}</p>
            </div>
            <div className="bg-white rounded-xl border border-[#E6D5C3] px-5 py-4">
              <p className="text-xs text-[#4A3025]/65">Jumlah Fasilitas</p>
              <p className="font-display text-3xl font-bold text-[#8B634B] mt-1 tabular-nums">{stats.facilities}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#FFFEFC] py-8 sm:py-10">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <MortgagePreviewCard
            estate={mortgagePreviewEstate}
            onViewDetail={(estate) => onViewDetail(estate.id)}
            onBrowseMap={() => onNavigate('peta')}
          />
        </div>
      </section>

      <LocalHousingExplorer onViewDetail={onViewDetail} />

      {/* Daftar Rekomendasi Perumahan */}
      <section className="py-14 lg:py-16 bg-[#F5EFE6]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-[#8B634B]">Pilihan Terkurasi</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#4A3025]">
                Daftar Rekomendasi Perumahan
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('cari')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#8B634B] hover:text-[#4A3025] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Lihat Semua Perumahan
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div key={n} className="bg-white rounded-xl border border-[#E6D5C3] h-[390px] animate-pulse" />
              ))}
            </div>
          ) : featured.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#E6D5C3] p-10 text-center">
              <p className="text-sm text-[#4A3025]/75">Belum ada data rekomendasi perumahan yang tersedia.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featured.map((estate) => (
                <EstateCard key={estate.id} estate={estate} onViewDetail={onViewDetail} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Keunggulan HomeFinder */}
      <section className="py-14 lg:py-16 bg-[#E6D5C3]/55 border-y border-[#E6D5C3]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-10 space-y-2">
            <p className="text-sm font-medium text-[#8B634B]">Mengapa Memilih Kami</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#4A3025]">
              Keunggulan HomeFinder dalam Pencarian Hunian
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-[#E6D5C3] p-6 space-y-2">
              <h3 className="font-display text-xl font-semibold text-[#4A3025]">
                01. Pemetaan Geospasial Akurat
              </h3>
              <p className="text-sm text-[#4A3025]/80 leading-relaxed">
                Setiap lokasi perumahan dilengkapi titik koordinat lintang dan bujur asli pada peta OpenStreetMap sehingga Anda dapat menilai jarak ke fasilitas umum sebelum survei langsung.
              </p>
            </div>

            <div className="bg-white rounded-xl border border-[#E6D5C3] p-6 space-y-2">
              <h3 className="font-display text-xl font-semibold text-[#4A3025]">
                02. Informasi Tipe Unit Terstruktur
              </h3>
              <p className="text-sm text-[#4A3025]/80 leading-relaxed">
                Bandingkan luas tanah, luas bangunan, jumlah kamar, harga transparan, dan status ketersediaan setiap unit rumah secara jelas dalam satu halaman detail.
              </p>
            </div>

            <div className="bg-white rounded-xl border border-[#E6D5C3] p-6 space-y-2">
              <h3 className="font-display text-xl font-semibold text-[#4A3025]">
                03. Daftar Favorit & Pertanyaan Langsung
              </h3>
              <p className="text-sm text-[#4A3025]/80 leading-relaxed">
                Simpan perumahan pilihan Anda ke daftar favorit pribadi dan kirimkan pertanyaan pembiayaan atau jadwal kunjungan langsung kepada pengembang.
              </p>
            </div>

            <div className="bg-white rounded-xl border border-[#E6D5C3] p-6 space-y-2">
              <h3 className="font-display text-xl font-semibold text-[#4A3025]">
                04. Pengembang Resmi Terverifikasi
              </h3>
              <p className="text-sm text-[#4A3025]/80 leading-relaxed">
                Seluruh data pengembang, proyek perumahan, dan fasilitas kawasan dikelola secara terpusat untuk memastikan informasi tetap akurat dan mutakhir.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Bagian Informasi dan Kontak */}
      <section className="py-14 lg:py-16 bg-[#F5EFE6]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <div className="bg-white rounded-2xl border border-[#E6D5C3] p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-3">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#4A3025]">
                Butuh Bantuan Memilih Perumahan yang Tepat?
              </h2>
              <p className="text-sm sm:text-base text-[#4A3025]/80 leading-relaxed">
                Tim layanan informasi kami siap membantu menghubungkan Anda dengan pengembang resmi untuk konsultasi tipe rumah, ketersediaan unit, maupun jadwal survei lokasi.
              </p>
              <div className="pt-2 flex flex-wrap gap-6 text-sm text-[#4A3025]">
                <span className="inline-flex items-center gap-2 tabular-nums">
                  <Phone className="w-4 h-4 text-[#8B634B]" />
                  (021) 7894-5100
                </span>
                <span className="inline-flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#8B634B]" />
                  layanan@homefinder.id
                </span>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col sm:flex-row lg:justify-end gap-3">
              <button
                type="button"
                onClick={() => onNavigate('peta')}
                className="px-5 py-3 text-sm font-medium border border-[#8B634B] text-[#8B634B] rounded-lg hover:bg-[#F5EFE6] transition-colors whitespace-nowrap cursor-pointer"
              >
                Buka Peta Perumahan
              </button>
              <button
                type="button"
                onClick={() => onNavigate('inquiry')}
                className="px-5 py-3 text-sm font-semibold bg-[#8B634B] text-white rounded-lg hover:bg-[#4A3025] transition-colors whitespace-nowrap cursor-pointer"
              >
                Hubungi Pengembang
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
