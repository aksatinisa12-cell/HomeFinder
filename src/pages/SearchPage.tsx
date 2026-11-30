import React, { useState, useEffect, useCallback } from 'react';
import { Search, RotateCcw } from 'lucide-react';
import { HousingEstate } from '../types';
import { EstateCard } from '../components/EstateCard';
import { filterEstates, getBangkaFallbackEstates } from '../utils/estateData';
import { fetchBangkaEstates } from '../utils/estateApi';

interface SearchPageProps {
  initialQuery?: string;
  onViewDetail: (id: number) => void;
}

export function SearchPage({ initialQuery = '', onViewDetail }: SearchPageProps) {
  const [nameQuery, setNameQuery] = useState(initialQuery);
  const [location, setLocation] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [houseType, setHouseType] = useState('');
  const [status, setStatus] = useState('');

  const [estates, setEstates] = useState<HousingEstate[]>([]);
  const [loading, setLoading] = useState(true);
  const [dataNotice, setDataNotice] = useState('');

  const fetchEstates = useCallback(
    async (overrides?: {
      q?: string;
      loc?: string;
      min?: string;
      max?: string;
      type?: string;
      st?: string;
    }) => {
      setLoading(true);
      setDataNotice('');
      try {
        const params = new URLSearchParams();
        const qVal = overrides ? overrides.q ?? '' : nameQuery;
        const locVal = overrides ? overrides.loc ?? '' : location;
        const minVal = overrides ? overrides.min ?? '' : minPrice;
        const maxVal = overrides ? overrides.max ?? '' : maxPrice;
        const typeVal = overrides ? overrides.type ?? '' : houseType;
        const stVal = overrides ? overrides.st ?? '' : status;

        if (qVal.trim()) params.set('q', qVal.trim());
        if (locVal.trim()) params.set('location', locVal.trim());
        if (minVal.trim()) params.set('minPrice', minVal.trim());
        if (maxVal.trim()) params.set('maxPrice', maxVal.trim());
        if (typeVal.trim()) params.set('type', typeVal.trim());
        if (stVal.trim()) params.set('status', stVal.trim());

        const filters = {
          q: qVal,
          location: locVal,
          minPrice: minVal,
          maxPrice: maxVal,
          type: typeVal,
          status: stVal,
        };
        const bangkaEstates = await fetchBangkaEstates(params);
        if (bangkaEstates.length === 0) {
          setEstates(getBangkaFallbackEstates(filters));
          setDataNotice('Data perumahan Pulau Bangka belum tersedia dari API. Menampilkan data pratinjau.');
        } else {
          setEstates(filterEstates(bangkaEstates, filters));
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'API belum dapat dihubungi.';
        setEstates(getBangkaFallbackEstates({
          q: overrides ? overrides.q ?? '' : nameQuery,
          location: overrides ? overrides.loc ?? '' : location,
          minPrice: overrides ? overrides.min ?? '' : minPrice,
          maxPrice: overrides ? overrides.max ?? '' : maxPrice,
          type: overrides ? overrides.type ?? '' : houseType,
          status: overrides ? overrides.st ?? '' : status,
        }));
        setDataNotice(`Backend belum merespons. Menampilkan data pratinjau Pulau Bangka. (${message})`);
      } finally {
        setLoading(false);
      }
    },
    [nameQuery, location, minPrice, maxPrice, houseType, status]
  );

  useEffect(() => {
    setNameQuery(initialQuery);
    fetchEstates({
      q: initialQuery,
      loc: '',
      min: '',
      max: '',
      type: '',
      st: '',
    });
  }, [initialQuery]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchEstates();
  };

  const handleReset = () => {
    setNameQuery('');
    setLocation('');
    setMinPrice('');
    setMaxPrice('');
    setHouseType('');
    setStatus('');
    fetchEstates({ q: '', loc: '', min: '', max: '', type: '', st: '' });
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-2">
        <p className="text-sm font-medium text-[#8B634B]">Katalog Hunian</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#4A3025]">
          Cari Perumahan
        </h1>
        <p className="text-sm sm:text-base text-[#4A3025]/75 max-w-2xl">
          Cari hunian di Pulau Bangka berdasarkan nama, kota, rentang harga, tipe rumah, dan ketersediaan unit.
        </p>
      </div>

      {/* Formulir Penyaringan */}
      <form onSubmit={handleSearch} className="bg-white rounded-xl border border-[#E6D5C3] p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="cari-nama" className="block text-xs font-semibold text-[#4A3025]">
              Nama Perumahan
            </label>
            <input
              id="cari-nama"
              type="text"
              value={nameQuery}
              onChange={(e) => setNameQuery(e.target.value)}
              placeholder="Contoh: Graha Kemang"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/35 text-[#4A3025] focus:outline-none focus:border-[#8B634B]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cari-lokasi" className="block text-xs font-semibold text-[#4A3025]">
              Lokasi / Kota
            </label>
            <input
              id="cari-lokasi"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Contoh: Pangkalpinang, Sungailiat, Balunijuk, Merawang"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/35 text-[#4A3025] focus:outline-none focus:border-[#8B634B]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cari-tipe" className="block text-xs font-semibold text-[#4A3025]">
              Tipe Rumah
            </label>
            <input
              id="cari-tipe"
              type="text"
              value={houseType}
              onChange={(e) => setHouseType(e.target.value)}
              placeholder="Contoh: Tipe 45, Tipe 90, Cendana"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/35 text-[#4A3025] focus:outline-none focus:border-[#8B634B]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cari-min" className="block text-xs font-semibold text-[#4A3025]">
              Harga Minimum (Rp)
            </label>
            <input
              id="cari-min"
              type="number"
              min={0}
              step={50000000}
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              placeholder="Contoh: 500000000"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/35 text-[#4A3025] tabular-nums focus:outline-none focus:border-[#8B634B]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cari-max" className="block text-xs font-semibold text-[#4A3025]">
              Harga Maksimum (Rp)
            </label>
            <input
              id="cari-max"
              type="number"
              min={0}
              step={50000000}
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="Contoh: 2500000000"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/35 text-[#4A3025] tabular-nums focus:outline-none focus:border-[#8B634B]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cari-status" className="block text-xs font-semibold text-[#4A3025]">
              Status Ketersediaan
            </label>
            <select
              id="cari-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/35 text-[#4A3025] focus:outline-none focus:border-[#8B634B]"
            >
              <option value="">Semua Status</option>
              <option value="Tersedia">Tersedia</option>
              <option value="Terbatas">Terbatas</option>
              <option value="Terjual Habis">Terjual Habis</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E6D5C3]/70">
          <p className="text-xs text-[#4A3025]/70 tabular-nums">
            Menampilkan {estates.length} perumahan yang sesuai
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border border-[#E6D5C3] text-[#4A3025] rounded-lg hover:bg-[#F5EFE6] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Atur Ulang
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold bg-[#8B634B] text-white rounded-lg hover:bg-[#4A3025] transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
              Cari Perumahan
            </button>
          </div>
        </div>
      </form>

      {/* Hasil Pencarian */}
      {dataNotice && (
        <div role="status" className="bg-[#FFF8E8] rounded-xl border border-[#E6D5C3] p-4 text-sm text-[#674B36]">
          {dataNotice}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="bg-white rounded-xl border border-[#E6D5C3] h-[390px] animate-pulse" />
          ))}
        </div>
      ) : estates.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E6D5C3] p-12 text-center space-y-3">
          <p className="font-display text-xl font-semibold text-[#4A3025]">
            Perumahan Tidak Ditemukan
          </p>
          <p className="text-sm text-[#4A3025]/75 max-w-md mx-auto">
            Tidak ada data perumahan yang cocok dengan kriteria pencarian Anda. Coba ubah kata kunci atau atur ulang penyaring.
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="mt-2 px-5 py-2.5 text-sm font-medium bg-[#8B634B] text-white rounded-lg hover:bg-[#4A3025] transition-colors cursor-pointer"
          >
            Atur Ulang Pencarian
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {estates.map((estate) => (
            <EstateCard key={estate.id} estate={estate} onViewDetail={onViewDetail} />
          ))}
        </div>
      )}
    </div>
  );
}
