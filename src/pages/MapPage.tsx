import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Home,
  Layers,
  LocateFixed,
  MapPin,
  RotateCcw,
  Search,
} from 'lucide-react';
import { GeoPoint, HousingEstate } from '../types';
import { formatRupiah } from '../utils/format';
import { LeafletMap } from '../components/LeafletMap';
import { MortgagePreviewCard } from '../components/MortgagePreviewCard';
import { filterEstates, getBangkaFallbackEstates } from '../utils/estateData';
import { fetchBangkaEstates } from '../utils/estateApi';
import { getNearestBangkaLandmarks } from '../utils/bangkaLandmarks';
import {
  distanceInKilometers,
  isPointInsideBangkaGeometry,
  isPointInsideBangkaArea,
  parseBangkaAreaGeometry,
} from '../utils/spatial';

interface MapPageProps {
  onViewDetail: (id: number, estate?: HousingEstate) => void;
}

const PANGKALPINANG_FALLBACK: GeoPoint = { latitude: -2.12, longitude: 106.125 };

function isValidLocation(location: GeoPoint): boolean {
  return (
    Number.isFinite(location.latitude) &&
    Number.isFinite(location.longitude) &&
    location.latitude >= -90 &&
    location.latitude <= 90 &&
    location.longitude >= -180 &&
    location.longitude <= 180
  );
}

function findEstateContainingLocation(location: GeoPoint, estates: HousingEstate[]): HousingEstate | undefined {
  return estates
    .filter((estate) =>
      isPointInsideBangkaArea(location.latitude, location.longitude, estate.area_sekitar_geojson),
    )
    .sort(
      (left, right) =>
        distanceInKilometers(location.latitude, location.longitude, left.latitude, left.longitude) -
        distanceInKilometers(location.latitude, location.longitude, right.latitude, right.longitude),
    )[0];
}

export function MapPage({ onViewDetail }: MapPageProps) {
  const [estates, setEstates] = useState<HousingEstate[]>(() => getBangkaFallbackEstates());
  const [loading, setLoading] = useState(true);
  const [dataNotice, setDataNotice] = useState('Menampilkan data pratinjau lokasi perumahan di Pulau Bangka.');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showAreaRadius, setShowAreaRadius] = useState(false);
  const [showNearbyEstates, setShowNearbyEstates] = useState(false);
  const [showNearbyLandmarks, setShowNearbyLandmarks] = useState(false);
  const [userLocation, setUserLocation] = useState<GeoPoint>(PANGKALPINANG_FALLBACK);
  const [locationSource, setLocationSource] = useState<'fallback' | 'device' | 'map'>('fallback');
  const [locationMessage, setLocationMessage] = useState('');
  const [locating, setLocating] = useState(false);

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
      setShowAreaRadius(false);
      setShowNearbyEstates(false);
      setShowNearbyLandmarks(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'API belum dapat dihubungi.';
      setEstates(getBangkaFallbackEstates({ q, maxPrice: max, type }));
      setSelectedId(null);
      setShowAreaRadius(false);
      setShowNearbyEstates(false);
      setShowNearbyLandmarks(false);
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

  const handleSelectEstate = (estateId: number) => {
    if (estateId !== selectedId) {
      setShowAreaRadius(false);
      setShowNearbyEstates(false);
      setShowNearbyLandmarks(false);
    }
    setSelectedId(estateId);
  };

  const setCurrentLocation = (location: GeoPoint, source: 'device' | 'map') => {
    if (!isValidLocation(location)) return;
    const coveringEstate = findEstateContainingLocation(location, estates);
    if (coveringEstate?.id !== selectedId) {
      setShowAreaRadius(false);
      setShowNearbyEstates(false);
    }
    setUserLocation(location);
    setLocationSource(source);
    setLocationMessage('');
    setSelectedId(coveringEstate?.id ?? null);
  };

  const handleMapClick = useCallback((location: GeoPoint) => {
    setCurrentLocation(location, 'map');
  }, [estates]);

  const handleLocateMe = () => {
    setLocationMessage('');
    if (!navigator.geolocation) {
      setCurrentLocation(PANGKALPINANG_FALLBACK, 'map');
      setLocationSource('fallback');
      setLocationMessage('Geolokasi tidak tersedia; posisi awal Pangkalpinang digunakan.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const location = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        if (isValidLocation(location)) {
          setCurrentLocation(location, 'device');
        } else {
          setCurrentLocation(PANGKALPINANG_FALLBACK, 'map');
          setLocationSource('fallback');
          setLocationMessage('Koordinat perangkat tidak valid; posisi awal Pangkalpinang digunakan.');
        }
        setLocating(false);
      },
      (error) => {
        const reason =
          error.code === error.PERMISSION_DENIED
            ? 'Izin lokasi tidak diberikan.'
            : error.code === error.POSITION_UNAVAILABLE
              ? 'Lokasi perangkat tidak tersedia.'
              : 'Permintaan lokasi perangkat melewati batas waktu.';
        setCurrentLocation(PANGKALPINANG_FALLBACK, 'map');
        setLocationSource('fallback');
        setLocationMessage(`${reason} Posisi awal Pangkalpinang digunakan.`);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  const selectedEstate = estates.find((estate) => estate.id === selectedId);
  const selectedArea = selectedEstate
    ? parseBangkaAreaGeometry(selectedEstate.area_sekitar_geojson)
    : null;
  const rankedEstates = useMemo(
    () =>
      estates
        .map((estate) => ({
          estate,
          distanceKm: distanceInKilometers(
            userLocation.latitude,
            userLocation.longitude,
            estate.latitude,
            estate.longitude,
          ),
        }))
        .sort((left, right) => left.distanceKm - right.distanceKm),
    [estates, userLocation],
  );
  const mortgagePreviewEstate = selectedEstate ??
    rankedEstates.find(({ estate }) =>
      estate.units?.some((unit) => unit.price > 0) || Number.isFinite(estate.min_price),
    )?.estate ??
    rankedEstates[0]?.estate;
  const nearbyEstates = selectedEstate
    ? rankedEstates.filter(({ estate }) =>
        selectedArea
          ? isPointInsideBangkaGeometry(estate.latitude, estate.longitude, selectedArea)
          : distanceInKilometers(
              selectedEstate.latitude,
              selectedEstate.longitude,
              estate.latitude,
              estate.longitude,
            ) <= 2,
      )
    : rankedEstates;
  const displayedRankedEstates = showNearbyEstates && selectedEstate
    ? nearbyEstates
    : rankedEstates;
  const nearestEstate = rankedEstates[0];
  const coveredEstate = useMemo(
    () => findEstateContainingLocation(userLocation, estates),
    [estates, userLocation],
  );
  const nearbyLandmarks = useMemo(
    () => getNearestBangkaLandmarks(userLocation.latitude, userLocation.longitude),
    [userLocation],
  );
  const totalUnitTypes = useMemo(
    () =>
      new Set(
        estates.flatMap((estate) => {
          const unitNames = estate.units?.map((unit) => unit.type_name).filter(Boolean) ?? [];
          return unitNames.length > 0
            ? unitNames
            : (estate.unit_types ?? '').split(' · ').filter(Boolean);
        }),
      ).size,
    [estates],
  );
  const pricedEstates = estates.filter(
    (estate) => Number.isFinite(estate.min_price) && Number.isFinite(estate.max_price),
  );
  const minimumPrice = pricedEstates.length
    ? Math.min(...pricedEstates.map((estate) => estate.min_price ?? 0))
    : undefined;
  const maximumPrice = pricedEstates.length
    ? Math.max(...pricedEstates.map((estate) => estate.max_price ?? estate.min_price ?? 0))
    : undefined;

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-[#8B634B]">Eksplorasi Geospasial</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#4A3025]">
            Jelajah Lokal — Perumahan di Sekitarmu
          </h1>
          <p className="text-sm text-[#4A3025]/75">
            Temukan hunian terdekat, cek area jangkauannya, dan jelajahi lingkungan di Pulau Bangka.
          </p>
        </div>
        <p className="text-xs font-medium text-[#8B634B] tabular-nums">
          {estates.length} lokasi perumahan ditampilkan
        </p>
      </div>

      <section aria-label="Ringkasan perumahan" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <article className="rounded-xl border border-[#E6D5C3] bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#8B634B]">
            <Home className="h-4 w-4" />
            Total Perumahan Aktif
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#4A3025]">{estates.length}</p>
          <p className="mt-1 text-xs text-[#4A3025]/65">Lokasi yang tampil di peta</p>
        </article>
        <article className="rounded-xl border border-[#E6D5C3] bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#8B634B]">
            <Layers className="h-4 w-4" />
            Total Tipe Unit / Kategori
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#4A3025]">{totalUnitTypes}</p>
          <p className="mt-1 text-xs text-[#4A3025]/65">Jenis tipe rumah terdata</p>
        </article>
        <article className="rounded-xl border border-[#E6D5C3] bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#8B634B]">
            <MapPin className="h-4 w-4" />
            Rentang Harga / Wilayah
          </div>
          <p className="mt-2 text-sm font-bold text-[#4A3025]">
            {minimumPrice !== undefined && maximumPrice !== undefined
              ? `${formatRupiah(minimumPrice)} – ${formatRupiah(maximumPrice)}`
              : 'Harga belum tersedia'}
          </p>
          <p className="mt-1 text-xs text-[#4A3025]/65">Pulau Bangka</p>
        </article>
      </section>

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

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.86fr)_minmax(300px,1fr)] gap-5 items-start">
        <section className="min-w-0 overflow-hidden rounded-2xl border border-[#E6D5C3] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6D5C3] bg-[#E6D5C3]/30 px-4 py-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#4A3025]">
                Jelajah Lokal — Perumahan di dekatmu
              </h2>
              <p className="mt-1 text-xs text-[#4A3025]/65">
                Klik peta untuk memindahkan pin Kamu dan mengecek area perumahan.
              </p>
            </div>
            <button
              type="button"
              onClick={handleLocateMe}
              disabled={locating}
              className="inline-flex items-center gap-2 rounded-lg bg-[#8B634B] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#4A3025] disabled:opacity-60 cursor-pointer"
            >
              <LocateFixed className="h-4 w-4" />
              {locating ? 'Mencari posisi...' : 'Posisi saya'}
            </button>
          </div>

          <div className="p-3 sm:p-4">
            <LeafletMap
              estates={estates}
              selectedEstateId={selectedId}
              areaEstateId={selectedEstate?.id ?? coveredEstate?.id ?? null}
              onMarkerClick={(estate) => handleSelectEstate(estate.id)}
              onSelectEstateDetail={onViewDetail}
              userLocation={userLocation}
              onMapClick={handleMapClick}
              landmarks={showNearbyLandmarks ? nearbyLandmarks : []}
              radiusRings={showAreaRadius ? [2000] : []}
              heightClass="h-[420px] sm:h-[540px]"
            />

            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg bg-[#F5EFE6]/65 px-3 py-2.5 text-xs text-[#4A3025]/75">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showAreaRadius}
                  onChange={(event) => setShowAreaRadius(event.target.checked)}
                  disabled={!selectedEstate}
                  className="h-4 w-4 accent-[#8B634B]"
                />
                Radius 2 km
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showNearbyLandmarks}
                  onChange={(event) => setShowNearbyLandmarks(event.target.checked)}
                  className="h-4 w-4 accent-[#8B634B]"
                />
                Fasilitas/landmark sekitar
              </label>
              <span className="inline-flex items-center gap-2">
                <span className="w-5 border-t-2 border-dashed border-[#674B36]" />
                Poligon area terpilih
              </span>
            </div>

            {showNearbyLandmarks && (
              <div className="mt-2 flex flex-wrap gap-2">
                {nearbyLandmarks.map((landmark) => (
                  <span
                    key={landmark.id}
                    className="rounded-full border border-[#E6D5C3] bg-white px-3 py-1 text-[11px] text-[#4A3025]"
                  >
                    {landmark.name} · ± {landmark.distanceKm.toFixed(1)} km
                  </span>
                ))}
              </div>
            )}

            <div className="mt-3" aria-live="polite">
              {coveredEstate ? (
                <div className="flex items-start gap-2 rounded-xl border border-[#2D6A4F]/30 bg-[#2D6A4F]/10 px-4 py-3 text-sm text-[#24543F]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">
                      Lokasimu masuk area jangkauan {coveredEstate.name}!
                    </p>
                    <p className="mt-1 text-xs">
                      Pin: {userLocation.latitude.toFixed(5)}, {userLocation.longitude.toFixed(5)} ·{' '}
                      {locationSource === 'device'
                        ? 'lokasi perangkat'
                        : locationSource === 'map'
                          ? 'titik pilihan peta'
                          : 'titik awal Pangkalpinang'}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-[#E6D5C3] bg-[#FFF8E8] px-4 py-3 text-sm text-[#674B36]">
                  {nearestEstate ? (
                    <p>
                      Perumahan terdekat: <strong>{nearestEstate.estate.name}</strong> ·{' '}
                      <strong>{nearestEstate.distanceKm.toFixed(1)} km</strong>
                    </p>
                  ) : (
                    <p>Belum ada data perumahan untuk dihitung.</p>
                  )}
                  <p className="mt-1 text-xs">
                    Titik pilihan: {userLocation.latitude.toFixed(5)}, {userLocation.longitude.toFixed(5)}
                  </p>
                </div>
              )}
              {locationMessage && (
                <p role="status" className="mt-2 text-xs text-[#8B634B]">{locationMessage}</p>
              )}
            </div>
          </div>
        </section>

        <aside className="min-w-0 space-y-4">
          <section className="overflow-hidden rounded-2xl border border-[#E6D5C3] bg-white">
            <div className="flex items-center justify-between gap-2 border-b border-[#E6D5C3] bg-[#E6D5C3]/30 px-4 py-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#4A3025]">Perumahan di sekitarmu</h2>
                <p className="mt-1 text-xs text-[#4A3025]/65">Diurutkan berdasarkan jarak dari pin Kamu</p>
              </div>
              <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-[#8B634B]">
                {displayedRankedEstates.length}
              </span>
            </div>

            {selectedEstate && (
              <label className="flex items-start gap-2 border-b border-[#E6D5C3]/70 px-4 py-3 text-xs text-[#4A3025] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showNearbyEstates}
                  onChange={(event) => setShowNearbyEstates(event.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#8B634B]"
                />
                Tampilkan hanya perumahan dalam poligon pilihan
              </label>
            )}

            <div className="max-h-[420px] divide-y divide-[#E6D5C3]/70 overflow-y-auto">
              {loading ? (
                <div className="space-y-3 p-4">
                  {[1, 2, 3].map((item) => (
                    <div key={item} className="h-16 animate-pulse rounded-lg bg-[#F5EFE6]" />
                  ))}
                </div>
              ) : displayedRankedEstates.length === 0 ? (
                <p className="p-5 text-sm text-[#4A3025]/70">
                  Tidak ada perumahan lain yang tercatat di dalam poligon ini.
                </p>
              ) : (
                displayedRankedEstates.map(({ estate, distanceKm }) => {
                  const isSelected = selectedId === estate.id;
                  const unitTypeCount = new Set(
                    estate.units?.map((unit) => unit.type_name).filter(Boolean) ??
                      (estate.unit_types ?? '').split(' · ').filter(Boolean),
                  ).size;
                  return (
                    <button
                      type="button"
                      key={estate.id}
                      onClick={() => handleSelectEstate(estate.id)}
                      className={`block w-full px-4 py-3 text-left transition-colors cursor-pointer ${
                        isSelected ? 'bg-[#F5EFE6]' : 'hover:bg-[#F5EFE6]/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span className="font-display text-sm font-semibold text-[#4A3025]">
                          {estate.name}
                        </span>
                        <span className="shrink-0 text-xs font-bold tabular-nums text-[#8B634B]">
                          {distanceKm.toFixed(1)} km
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-1 text-xs text-[#4A3025]/65">
                        {estate.address || estate.city}
                      </p>
                      {(estate.is_featured || (estate.promo_label && estate.promo_label !== 'Tersedia')) && (
                        <span className="mt-1 inline-flex items-center rounded-full bg-[#F5E7C5] px-2 py-0.5 text-[10px] font-semibold text-[#725016]">
                          {estate.is_featured ? 'Unggulan' : estate.promo_label?.replace('Featured / ', '')}
                        </span>
                      )}
                      <p className="mt-1 text-[11px] text-[#8B634B]">
                        {unitTypeCount} tipe unit · mulai {formatRupiah(estate.min_price)}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          <MortgagePreviewCard
            estate={mortgagePreviewEstate}
            onViewDetail={(estate) => onViewDetail(estate.id, estate)}
          />

          {selectedEstate && (
            <section className="rounded-2xl border border-[#E6D5C3] bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8B634B]">
                Perumahan terpilih
              </p>
              <h3 className="mt-1 font-display text-lg font-bold text-[#4A3025]">
                {selectedEstate.name}
              </h3>
              <p className="mt-1 text-xs text-[#4A3025]/70">
                {selectedEstate.address || selectedEstate.city}
              </p>
              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="text-sm font-bold text-[#8B634B]">
                  Mulai {formatRupiah(selectedEstate.min_price)}
                </span>
                <span className="text-xs tabular-nums text-[#4A3025]/65">
                  {distanceInKilometers(
                    userLocation.latitude,
                    userLocation.longitude,
                    selectedEstate.latitude,
                    selectedEstate.longitude,
                  ).toFixed(1)} km
                </span>
              </div>
              <button
                type="button"
                onClick={() => onViewDetail(selectedEstate.id, selectedEstate)}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#8B634B] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#4A3025] cursor-pointer"
              >
                Lihat Detail
                <ArrowRight className="h-4 w-4" />
              </button>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
