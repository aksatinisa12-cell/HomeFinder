import React, { useState, useEffect, useCallback } from 'react';
import { Search, MapPin, RotateCcw, ArrowRight } from 'lucide-react';
import { HousingEstate } from '../types';
import { formatRupiah } from '../utils/format';
import { LeafletMap } from '../components/LeafletMap';
import { filterEstates, getBangkaFallbackEstates, normalizeBangkaCoordinates } from '../utils/estateData';
import { fetchBangkaEstates } from '../utils/estateApi';

interface MapPageProps {
  onViewDetail: (id: number, estate?: HousingEstate) => void;
}

export function MapPage({ onViewDetail }: MapPageProps) {
  const [estates, setEstates] = useState<HousingEstate[]>(() => getBangkaFallbackEstates());
  const [loading, setLoading] = useState(true);
  const [dataNotice, setDataNotice] = useState('Menampilkan data pratinjau lokasi perumahan di Pulau Bangka.');
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const [locationQuery, setLocationQuery] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [houseType, setHouseType] = useState('');

  const loadMapEstates = useCallback(async (q = '', max = '', type = '') => {
    setLoading(true);
    setDataNotice('');
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (max.trim()) params.set('maxPrice', max.trim());
      if (type.trim()) params.set('type', type.trim());
      const bangkaEstates = await fetchBangkaEstates(params);
      if (bangkaEstates.length === 0) {
        setEstates(getBangkaFallbackEstates({ q, maxPrice: max, type }));
        setDataNotice('Data perumahan Pulau Bangka belum tersedia dari API. Menampilkan data pratinjau.');
      } else {
        setEstates(filterEstates(bangkaEstates, { q, maxPrice: max, type }));
      }
      setSelectedId(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'API belum dapat dihubungi.';
      setEstates(getBangkaFallbackEstates({ q, maxPrice: max, type }));
      setSelectedId(null);
      setDataNotice(`Backend belum merespons. Menampilkan data pratinjau Pulau Bangka. (${message})`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMapEstates();
  }, [loadMapEstates]);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadMapEstates(locationQuery, maxPrice, houseType);
  };

  const handleReset = () => {
    setLocationQuery('');
    setMaxPrice('');
    setHouseType('');
    loadMapEstates('', '', '');
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-[#8B634B]">Eksplorasi Geospasial</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#4A3025]">
            Peta Persebaran Perumahan
          </h1>
          <p className="text-sm text-[#4A3025]/75">
            Jelajahi lokasi perumahan di Pangkalpinang, Sungailiat, Balunijuk, Pagarawan, Merawang, dan wilayah Pulau Bangka lainnya. Peta dimulai dari sekitar Pangkalpinang.
          </p>
        </div>
        <p className="text-xs font-medium text-[#8B634B] tabular-nums">
          {estates.length} lokasi perumahan ditampilkan
        </p>
      </div>

      {dataNotice && (
        <div role="status" className="bg-[#FFF8E8] rounded-xl border border-[#E6D5C3] p-4 text-sm text-[#674B36]">
          {dataNotice}
        </div>
      )}

      {/* Bilah Pencarian & Penyaring Peta */}
      <form onSubmit={handleFilterSubmit} className="bg-white rounded-xl border border-[#E6D5C3] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
        <div className="lg:col-span-4 space-y-1">
          <label htmlFor="peta-cari" className="block text-xs font-semibold text-[#4A3025]">
            Cari Lokasi atau Nama Perumahan
          </label>
          <input
            id="peta-cari"
            type="text"
            value={locationQuery}
            onChange={(e) => setLocationQuery(e.target.value)}
            placeholder="Contoh: Pangkalpinang, Balunijuk, Pagarawan, Merawang"
            className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/35 text-[#4A3025] focus:outline-none focus:border-[#8B634B]"
          />
        </div>

        <div className="lg:col-span-3 space-y-1">
          <label htmlFor="peta-harga" className="block text-xs font-semibold text-[#4A3025]">
            Harga Maksimal
          </label>
          <select
            id="peta-harga"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/35 text-[#4A3025] focus:outline-none focus:border-[#8B634B]"
          >
            <option value="">Semua Harga</option>
            <option value="1000000000">Di bawah Rp 1 Miliar</option>
            <option value="2000000000">Di bawah Rp 2 Miliar</option>
            <option value="3000000000">Di bawah Rp 3 Miliar</option>
            <option value="5000000000">Di bawah Rp 5 Miliar</option>
          </select>
        </div>

        <div className="lg:col-span-2 space-y-1">
          <label htmlFor="peta-tipe" className="block text-xs font-semibold text-[#4A3025]">
            Tipe Rumah
          </label>
          <input
            id="peta-tipe"
            type="text"
            value={houseType}
            onChange={(e) => setHouseType(e.target.value)}
            placeholder="Misal: 45, 90, 120"
            className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/35 text-[#4A3025] focus:outline-none focus:border-[#8B634B]"
          />
        </div>

        <div className="lg:col-span-3 flex items-center gap-2">
          <button
            type="submit"
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold bg-[#8B634B] text-white rounded-lg hover:bg-[#4A3025] transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
            Terapkan
          </button>
          <button
            type="button"
            onClick={handleReset}
            title="Atur Ulang Penyaring"
            className="px-3 py-2 text-sm border border-[#E6D5C3] text-[#4A3025] rounded-lg hover:bg-[#F5EFE6] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </form>

      {/* Tata Letak Peta & Daftar Lokasi */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 bg-white rounded-xl border border-[#E6D5C3] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E6D5C3] bg-[#E6D5C3]/35">
            <h2 className="text-sm font-semibold text-[#4A3025]">Daftar Lokasi Perumahan</h2>
          </div>

          <div className="max-h-[540px] overflow-y-auto divide-y divide-[#E6D5C3]/70">
            {loading ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-20 bg-[#F5EFE6] rounded-lg animate-pulse" />
                ))}
              </div>
            ) : estates.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#4A3025]/70">
                Tidak ada lokasi yang sesuai dengan penyaring saat ini.
              </div>
            ) : (
              estates.map((estate) => {
                const isSelected = selectedId === estate.id;
                const coordinates = normalizeBangkaCoordinates(estate.latitude, estate.longitude);
                return (
                  <div
                    key={estate.id}
                    className={`p-4 transition-colors ${
                      isSelected ? 'bg-[#E6D5C3]/45' : 'hover:bg-[#F5EFE6]/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(estate.id)}
                      className="w-full text-left space-y-1.5 cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display text-base font-semibold text-[#4A3025]">
                          {estate.name || 'Hunian Pulau Bangka'}
                        </h3>
                        <MapPin className={`w-4 h-4 shrink-0 mt-0.5 ${isSelected ? 'text-[#4A3025]' : 'text-[#8B634B]'}`} />
                      </div>
                      <p className="text-xs text-[#4A3025]/70 line-clamp-1">
                        {estate.address || estate.city || 'Pulau Bangka'}
                      </p>
                      <p className="text-xs font-semibold text-[#8B634B] tabular-nums">
                        Mulai {formatRupiah(estate.min_price)}
                      </p>
                    </button>

                    <div className="mt-2.5 flex items-center justify-between text-xs">
                      <span className="font-mono-num text-[#4A3025]/55">
                        {coordinates
                          ? `${coordinates.latitude.toFixed(5)}, ${coordinates.longitude.toFixed(5)}`
                          : 'Koordinat tidak valid'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onViewDetail(estate.id, estate)}
                        className="inline-flex items-center gap-1 font-semibold text-[#8B634B] hover:text-[#4A3025] cursor-pointer"
                      >
                        Lihat Detail
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-8">
          <LeafletMap
            estates={estates}
            selectedEstateId={selectedId}
            onMarkerClick={(estate) => setSelectedId(estate.id)}
            onSelectEstateDetail={onViewDetail}
            heightClass="h-[585px]"
          />
        </div>
      </div>
    </div>
  );
}
