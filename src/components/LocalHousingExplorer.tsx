import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Home, Layers, LocateFixed, MapPin } from 'lucide-react';
import { GeoPoint, HousingEstate } from '../types';
import { LeafletMap } from './LeafletMap';
import { formatRupiah } from '../utils/format';
import { fetchBangkaEstates } from '../utils/estateApi';
import { getBangkaFallbackEstates } from '../utils/estateData';
import { distanceInKilometers, isPointInsideBangkaArea } from '../utils/spatial';

interface LocalHousingExplorerProps {
  onViewDetail: (id: number, estate?: HousingEstate) => void;
}

const PANGKALPINANG_FALLBACK: GeoPoint = { latitude: -2.12, longitude: 106.125 };
const COVERED_CITIES = 'Pangkalpinang, Sungailiat, Merawang, Balunijuk, Pagarawan, Muntok, Koba, Toboali';

function getEstateUnitTypes(estate: HousingEstate): string[] {
  const unitTypes = estate.units?.map((unit) => unit.type_name).filter(Boolean) ?? [];
  return [...new Set(unitTypes.length ? unitTypes : (estate.unit_types ?? '').split(' · ').filter(Boolean))];
}

function findEstateCoveringLocation(location: GeoPoint, estates: HousingEstate[]): HousingEstate | undefined {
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

export function LocalHousingExplorer({ onViewDetail }: LocalHousingExplorerProps) {
  const [estates, setEstates] = useState<HousingEstate[]>(() => getBangkaFallbackEstates());
  const [loading, setLoading] = useState(true);
  const [dataNotice, setDataNotice] = useState('');
  const [userLocation, setUserLocation] = useState<GeoPoint>(PANGKALPINANG_FALLBACK);
  const [locationSource, setLocationSource] = useState<'fallback' | 'device' | 'map'>('fallback');
  const [locationMessage, setLocationMessage] = useState('');
  const [locating, setLocating] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;

    const loadEstates = async () => {
      try {
        const data = await fetchBangkaEstates(new URLSearchParams());
        if (!active) return;
        if (data.length > 0) {
          setEstates(data);
          setDataNotice('');
        } else {
          setEstates(getBangkaFallbackEstates());
          setDataNotice('Data perumahan belum tersedia dari API. Menampilkan data pratinjau Pulau Bangka.');
        }
      } catch (error) {
        if (!active) return;
        const message = error instanceof Error ? error.message : 'API belum dapat dihubungi.';
        setEstates(getBangkaFallbackEstates());
        setDataNotice(`Backend belum merespons. Menampilkan data pratinjau Pulau Bangka. (${message})`);
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadEstates();
    return () => {
      active = false;
    };
  }, []);

  const setCurrentLocation = useCallback((location: GeoPoint, source: 'device' | 'map' | 'fallback') => {
    if (
      !Number.isFinite(location.latitude) ||
      !Number.isFinite(location.longitude) ||
      location.latitude < -90 ||
      location.latitude > 90 ||
      location.longitude < -180 ||
      location.longitude > 180
    ) {
      return;
    }

    setUserLocation(location);
    setLocationSource(source);
    setLocationMessage('');
    setSelectedId(findEstateCoveringLocation(location, estates)?.id ?? null);
  }, [estates]);

  const handleMapClick = useCallback((location: GeoPoint) => {
    setCurrentLocation(location, 'map');
  }, [setCurrentLocation]);

  const handleLocateMe = () => {
    setLocationMessage('');
    if (!navigator.geolocation) {
      setCurrentLocation(PANGKALPINANG_FALLBACK, 'fallback');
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
        if (
          Number.isFinite(location.latitude) &&
          Number.isFinite(location.longitude) &&
          location.latitude >= -90 &&
          location.latitude <= 90 &&
          location.longitude >= -180 &&
          location.longitude <= 180
        ) {
          setCurrentLocation(location, 'device');
        } else {
          setCurrentLocation(PANGKALPINANG_FALLBACK, 'fallback');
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
        setCurrentLocation(PANGKALPINANG_FALLBACK, 'fallback');
        setLocationMessage(`${reason} Posisi awal Pangkalpinang digunakan.`);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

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
  const coveringEstate = useMemo(
    () => findEstateCoveringLocation(userLocation, estates),
    [estates, userLocation],
  );
  const selectedEstate = estates.find((estate) => estate.id === selectedId);
  const totalUnitTypes = useMemo(
    () => new Set(estates.flatMap(getEstateUnitTypes)).size,
    [estates],
  );
  const nearestEstate = rankedEstates[0];

  const renderLocationStatus = () => (
    <div className="mt-3" aria-live="polite">
      {coveringEstate ? (
        <div className="flex items-start gap-2 rounded-xl border border-[#2D6A4F]/30 bg-[#2D6A4F]/10 px-4 py-3 text-sm text-[#24543F]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Lokasimu masuk area jangkauan {coveringEstate.name}!</p>
            <p className="mt-1 text-xs">
              Titik: {userLocation.latitude.toFixed(5)}, {userLocation.longitude.toFixed(5)} ·{' '}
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
      {locationMessage && <p role="status" className="mt-2 text-xs text-[#8B634B]">{locationMessage}</p>}
    </div>
  );

  return (
    <section className="border-y border-[#E6D5C3] bg-[#F5EFE6] py-14 lg:py-16" aria-labelledby="local-explorer-title">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-[#8B634B]">Eksplorasi Geospasial</p>
            <h2 id="local-explorer-title" className="mt-1 font-display text-2xl font-bold text-[#4A3025] sm:text-3xl">
              Jelajah Lokal — Perumahan di Sekitarmu
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[#4A3025]/75">
              Temukan hunian terdekat dan cek area jangkauannya di Pulau Bangka.
            </p>
          </div>
          <p className="text-xs font-medium tabular-nums text-[#8B634B]">
            {loading ? 'Memuat data perumahan…' : `${estates.length} lokasi perumahan`}
          </p>
        </div>

        <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <article className="rounded-xl border border-[#E6D5C3] bg-white p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-[#8B634B]">
              <Home className="h-4 w-4" />
              Total Perumahan Aktif
            </div>
            <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#4A3025]">{estates.length}</p>
            <p className="mt-1 text-xs text-[#4A3025]/65">Pulau Bangka</p>
          </article>
          <article className="rounded-xl border border-[#E6D5C3] bg-white p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-[#8B634B]">
              <Layers className="h-4 w-4" />
              Total Tipe Unit / Kategori Rumah
            </div>
            <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#4A3025]">{totalUnitTypes}</p>
            <p className="mt-1 text-xs text-[#4A3025]/65">Tipe unit tersedia</p>
          </article>
          <article className="rounded-xl border border-[#E6D5C3] bg-white p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-[#8B634B]">
              <MapPin className="h-4 w-4" />
              Wilayah Cakupan Utama
            </div>
            <p className="mt-2 text-sm font-semibold leading-relaxed text-[#4A3025]">{COVERED_CITIES}</p>
          </article>
        </div>

        {dataNotice && (
          <div role="status" className="mb-5 rounded-xl border border-[#E6D5C3] bg-[#FFF8E8] p-4 text-sm text-[#674B36]">
            {dataNotice}
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.86fr)_minmax(300px,1fr)]">
          <section className="min-w-0 overflow-hidden rounded-2xl border border-[#E6D5C3] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6D5C3] bg-[#E6D5C3]/30 px-4 py-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#4A3025]">Perumahan di dekatmu</h3>
                <p className="mt-1 text-xs text-[#4A3025]/65">
                  Pilih titik di peta atau aktifkan lokasi untuk cek jangkauan area perumahan.
                </p>
              </div>
              <button
                type="button"
                onClick={handleLocateMe}
                disabled={locating}
                className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#8B634B] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#4A3025] disabled:opacity-60"
              >
                <LocateFixed className="h-4 w-4" />
                {locating ? 'Mencari posisi…' : 'Posisi saya'}
              </button>
            </div>
            <div className="p-3 sm:p-4">
              <LeafletMap
                estates={estates}
                selectedEstateId={selectedId}
                areaEstateId={selectedEstate?.id ?? coveringEstate?.id ?? null}
                onMarkerClick={(estate) => setSelectedId(estate.id)}
                onSelectEstateDetail={onViewDetail}
                userLocation={userLocation}
                onMapClick={handleMapClick}
                heightClass="h-[360px] sm:h-[440px]"
                zoom={8}
                selectedZoom={13}
              />
              {renderLocationStatus()}
            </div>
          </section>

          <aside className="min-w-0 space-y-4">
            <section className="overflow-hidden rounded-2xl border border-[#E6D5C3] bg-white">
              <div className="flex items-center justify-between gap-2 border-b border-[#E6D5C3] bg-[#E6D5C3]/30 px-4 py-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#4A3025]">Perumahan di sekitarmu</h3>
                  <p className="mt-1 text-xs text-[#4A3025]/65">Diurutkan dari pin Kamu</p>
                </div>
                <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-[#8B634B]">
                  {estates.length}
                </span>
              </div>
              <div className="max-h-[440px] divide-y divide-[#E6D5C3]/70 overflow-y-auto">
                {loading ? (
                  <div className="space-y-3 p-4">
                    {[1, 2, 3].map((item) => <div key={item} className="h-16 animate-pulse rounded-lg bg-[#F5EFE6]" />)}
                  </div>
                ) : rankedEstates.length === 0 ? (
                  <p className="p-5 text-sm text-[#4A3025]/70">Belum ada data perumahan di Pulau Bangka.</p>
                ) : (
                  rankedEstates.map(({ estate, distanceKm }) => {
                    const isSelected = selectedId === estate.id;
                    return (
                      <button
                        type="button"
                        key={estate.id}
                        onClick={() => setSelectedId(estate.id)}
                        aria-pressed={isSelected}
                        className={`block w-full px-4 py-3 text-left transition-colors ${
                          isSelected ? 'bg-[#F5EFE6]' : 'hover:bg-[#F5EFE6]/60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span className="font-display text-sm font-semibold text-[#4A3025]">{estate.name}</span>
                          <span className="shrink-0 text-xs font-bold tabular-nums text-[#8B634B]">
                            {distanceKm.toFixed(1)} km
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-1 text-xs text-[#4A3025]/65">
                          {estate.address || estate.city}
                        </p>
                        <p className="mt-1 text-[11px] text-[#8B634B]">
                          {getEstateUnitTypes(estate).length} tipe unit · mulai {formatRupiah(estate.min_price)}
                        </p>
                      </button>
                    );
                  })
                )}
              </div>
            </section>

            {selectedEstate && (
              <section className="rounded-2xl border border-[#E6D5C3] bg-white p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8B634B]">
                  Perumahan terpilih
                </p>
                <h3 className="mt-1 font-display text-lg font-bold text-[#4A3025]">{selectedEstate.name}</h3>
                <p className="mt-1 text-xs text-[#4A3025]/70">{selectedEstate.address || selectedEstate.city}</p>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-sm font-bold text-[#8B634B]">Mulai {formatRupiah(selectedEstate.min_price)}</span>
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
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#8B634B] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#4A3025]"
                >
                  Lihat Detail
                  <ArrowRight className="h-4 w-4" />
                </button>
              </section>
            )}
          </aside>
        </div>
      </div>
    </section>
  );
}
