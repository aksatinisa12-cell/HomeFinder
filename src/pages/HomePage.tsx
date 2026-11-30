import React, { useState, useEffect } from 'react';
import { Search, MapPin, ArrowRight, Phone, Mail, Building2 } from 'lucide-react';
import { HousingEstate, PlatformStats } from '../types';
import { apiFetch } from '../utils/api';
import { EstateCard } from '../components/EstateCard';
import { PageRoute } from '../components/Navbar';

interface HomePageProps {
  onNavigate: (page: PageRoute) => void;
  onSearchSubmit: (query: string) => void;
  onViewDetail: (id: number) => void;
}

export function HomePage({ onNavigate, onSearchSubmit, onViewDetail }: HomePageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [stats, setStats] = useState<PlatformStats>({ estates: 6, developers: 4, units: 13, facilities: 16 });
  const [featured, setFeatured] = useState<HousingEstate[]>([]);
  const [loading, setLoading] = useState(true);
  const [heroImgError, setHeroImgError] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<PlatformStats>('/api/stats'),
      apiFetch<HousingEstate[]>('/api/estates?featured=1'),
    ])
      .then(([statsData, estatesData]) => {
        if (!active) return;
        setStats(statsData);
        setFeatured(estatesData.slice(0, 6));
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit(searchQuery);
  };

  return (
    <div>
      {/* Bagian Hero */}
      <section className="bg-[#F5EFE6] border-b border-[#E6D5C3]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="space-y-4">
                <p className="text-sm font-medium text-[#8B634B]">
                  Sistem Informasi Geospasial Perumahan
                </p>
                <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-bold text-[#4A3025] leading-[1.12] tracking-tight text-balance">
                  Temukan Rumah Impian Anda Bersama HomeFinder
                </h1>
                <p className="text-base text-[#4A3025]/80 max-w-xl leading-relaxed">
                  HomeFinder membantu Anda menjelajahi persebaran lokasi perumahan di berbagai kota secara interaktif, membandingkan tipe unit, memeriksa kelengkapan fasilitas, dan terhubung langsung dengan pengembang terpercaya.
                </p>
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

            <div className="lg:col-span-6">
              <div className="w-full h-72 sm:h-96 lg:h-full min-h-[340px] rounded-2xl overflow-hidden border border-[#E6D5C3] bg-[#E6D5C3]">
                {!heroImgError ? (
                  <img
                    src="/src/assets/images/hero_modern_residence_1796052075630.jpg"
                    alt="Kawasan hunian modern HomeFinder bernuansa tropis minimalis"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#E6D5C3] to-[#F5EFE6] p-8 text-center">
                    <Building2 className="w-12 h-12 text-[#8B634B] mb-3" />
                    <p className="font-display text-xl font-semibold text-[#4A3025]">Hunian Pilihan HomeFinder</p>
                  </div>
                )}
              </div>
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
                onClick={() => onNavigate('pertanyaan')}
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
