import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Heart,
  MessageSquare,
  MapPin,
  Building2,
  BedDouble,
  Bath,
  Maximize2,
  Home,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Phone,
  Mail,
  Navigation,
} from 'lucide-react';
import { EstateDetail, HousingEstate } from '../types';
import { apiFetch } from '../utils/api';
import {
  getBangkaFallbackEstate,
  normalizeBangkaEstate,
  toEstateDetail,
} from '../utils/estateData';
import { formatRupiah } from '../utils/format';
import { getNearestBangkaLandmarks } from '../utils/bangkaLandmarks';
import { parseBangkaAreaGeometry } from '../utils/spatial';
import { useAuth } from '../context/AuthContext';
import { LeafletMap } from '../components/LeafletMap';

interface EstateDetailPageProps {
  estateId: number;
  initialEstate?: HousingEstate | null;
  backLabel?: string;
  onBack: () => void;
  onViewDetail: (estateId: number, estate?: HousingEstate) => void;
  onContactDeveloper: (estateId: number) => void;
  onRequireAuth: () => void;
}

export function EstateDetailPage({
  estateId,
  initialEstate,
  backLabel = 'Kembali ke Daftar Perumahan',
  onBack,
  onViewDetail,
  onContactDeveloper,
  onRequireAuth,
}: EstateDetailPageProps) {
  const { user } = useAuth();
  const [estate, setEstate] = useState<EstateDetail | null>(() =>
    initialEstate && initialEstate.id === estateId ? toEstateDetail(initialEstate) : null,
  );
  const [loading, setLoading] = useState(() => !(initialEstate && initialEstate.id === estateId));
  const [error, setError] = useState('');
  const [dataNotice, setDataNotice] = useState('');
  const [favLoading, setFavLoading] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    let active = true;
    const matchedInitial =
      initialEstate && initialEstate.id === estateId ? toEstateDetail(initialEstate) : null;

    setLoading(!matchedInitial);
    setEstate(matchedInitial);
    setError('');
    setDataNotice('');
    setFeedback('');
    setImgError(false);

    const loadEstate = async () => {
      try {
        const payload = await apiFetch<unknown>(`/homefinder-api/estates/${estateId}`);
        const data = normalizeBangkaEstate(payload);
        if (!data) throw new Error('Data detail perumahan tidak memiliki koordinat atau format yang valid.');
        if (active) setEstate(data);
        if (user) {
          try {
            const favorite = await apiFetch<{ is_favorite: boolean }>(`/api/favorites/${estateId}`);
            if (active) setEstate({ ...data, is_favorite: favorite.is_favorite });
          } catch {
            // Detail tetap dapat dibaca meskipun status favorit belum tersedia.
          }
        }
      } catch (err) {
        const fallback = matchedInitial ?? getBangkaFallbackEstate(estateId);
        if (active && fallback) {
          setEstate(fallback);
          setDataNotice(
            matchedInitial
              ? 'Menampilkan data perumahan yang dipilih karena API detail sedang tidak tersedia.'
              : 'Data pratinjau HomeFinder ditampilkan karena detail belum tersedia dari API.',
          );
        } else if (active) {
          setError(err instanceof Error ? err.message : 'Gagal memuat detail perumahan.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadEstate();
    return () => {
      active = false;
    };
  }, [estateId, initialEstate, user]);

  const handleToggleFavorite = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!estate) return;

    setFavLoading(true);
    setFeedback('');
    try {
      if (estate.is_favorite) {
        await apiFetch(`/api/favorites/${estate.id}`, { method: 'DELETE' });
        setEstate({ ...estate, is_favorite: false });
        setFeedback('Perumahan telah dihapus dari daftar favorit Anda.');
      } else {
        await apiFetch('/api/favorites', {
          method: 'POST',
          body: JSON.stringify({ estate_id: estate.id }),
        });
        setEstate({ ...estate, is_favorite: true });
        setFeedback('Perumahan berhasil ditambahkan ke daftar favorit Anda.');
      }
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal memperbarui daftar favorit.');
    } finally {
      setFavLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="h-8 w-56 bg-[#E6D5C3] rounded-lg animate-pulse" />
        <div className="h-[380px] bg-white rounded-2xl border border-[#E6D5C3] animate-pulse" />
      </div>
    );
  }

  if (error || !estate) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 text-center space-y-4">
        <p className="text-base text-[#991B1B]">{error || 'Data perumahan tidak ditemukan.'}</p>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#8B634B] text-white rounded-lg cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {backLabel}
        </button>
      </div>
    );
  }

  const fullAddress =
    estate.city && !estate.address.toLocaleLowerCase('id').includes(estate.city.toLocaleLowerCase('id'))
      ? `${estate.address}, ${estate.city}`
      : estate.address;
  const nearbyLandmarks = getNearestBangkaLandmarks(estate.latitude, estate.longitude);
  const hasAreaGeometry = parseBangkaAreaGeometry(estate.area_sekitar_geojson) !== null;

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#8B634B] hover:text-[#4A3025] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {backLabel}
        </button>
      </div>

      {feedback && (
        <div className="bg-white border border-[#8B634B] text-[#4A3025] px-4 py-3 rounded-xl text-sm">
          {feedback}
        </div>
      )}
      {dataNotice && (
        <div role="status" className="bg-[#FFF8E8] border border-[#E6D5C3] text-[#674B36] px-4 py-3 rounded-xl text-sm">
          {dataNotice}
        </div>
      )}

      {/* Kepala Detail & Foto Utama */}
      <div className="bg-white rounded-2xl border border-[#E6D5C3] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 bg-[#E6D5C3] min-h-[280px] lg:min-h-[400px]">
          {!imgError && estate.image_url ? (
            <img
              src={estate.image_url}
              alt={estate.name}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-[#8B634B]">
              <Home className="w-12 h-12 mb-2" />
              <span className="font-display text-lg font-semibold text-[#4A3025]">{estate.name}</span>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#8B634B]">
              <span>{estate.city}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5" />
                {estate.developer_name}
              </span>
            </div>

            <h1 className="font-display text-3xl font-bold text-[#4A3025] leading-tight">
              {estate.name}
            </h1>

            <p className="text-sm text-[#4A3025]/80 flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#8B634B] shrink-0 mt-0.5" />
              <span>{fullAddress}</span>
            </p>

            <p className="text-xs font-mono-num text-[#4A3025]/70 flex items-center gap-2">
              <Navigation className="w-3.5 h-3.5 text-[#8B634B] shrink-0" />
              <span>
                Lat {estate.latitude.toFixed(5)}, Lng {estate.longitude.toFixed(5)}
              </span>
            </p>

            <p className="text-sm text-[#4A3025]/80 leading-relaxed pt-2 border-t border-[#E6D5C3]/70">
              {estate.description || 'Deskripsi perumahan belum tersedia.'}
            </p>

            <div className="rounded-xl bg-[#F5EFE6]/70 border border-[#E6D5C3]/80 p-3.5 space-y-1.5 text-xs text-[#4A3025]/85">
              <p className="font-semibold text-[#4A3025] flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#8B634B]" />
                Pengembang: {estate.developer_name || 'Pengembang belum tersedia'}
              </p>
              {estate.developer_phone && (
                <p className="flex items-center gap-1.5 text-[#4A3025]/75 tabular-nums">
                  <Phone className="w-3.5 h-3.5 text-[#8B634B]" />
                  {estate.developer_phone}
                </p>
              )}
              {estate.developer_email && (
                <p className="flex items-center gap-1.5 text-[#4A3025]/75">
                  <Mail className="w-3.5 h-3.5 text-[#8B634B]" />
                  {estate.developer_email}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-[#E6D5C3]/70">
            <button
              type="button"
              onClick={handleToggleFavorite}
              disabled={favLoading}
              className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg border transition-colors cursor-pointer ${
                estate.is_favorite
                  ? 'bg-[#E6D5C3] border-[#8B634B] text-[#4A3025]'
                  : 'bg-white border-[#8B634B] text-[#8B634B] hover:bg-[#F5EFE6]'
              }`}
            >
              <Heart className={`w-4 h-4 ${estate.is_favorite ? 'fill-[#8B634B] text-[#8B634B]' : ''}`} />
              {estate.is_favorite ? 'Tersimpan di Favorit (Klik untuk Hapus)' : 'Tambahkan ke Favorit'}
            </button>

            <button
              type="button"
              onClick={() => onContactDeveloper(estate.id)}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold bg-[#8B634B] text-white rounded-lg hover:bg-[#4A3025] transition-colors cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              Hubungi Pengembang
            </button>
          </div>
        </div>
      </div>

      {/* Daftar Tipe Rumah */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold text-[#4A3025]">
            Daftar Tipe Unit Rumah
          </h2>
          <p className="text-sm text-[#4A3025]/75">
            Rincian spesifikasi ukuran tanah, bangunan, kamar tidur, harga, dan ketersediaan unit.
          </p>
        </div>

        {estate.units.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#E6D5C3] p-6 text-sm text-[#4A3025]/70">
            Belum ada informasi tipe unit rumah yang tercatat untuk perumahan ini.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {estate.units.map((unit) => {
              const StatusIcon =
                unit.availability_status === 'Tersedia'
                  ? CheckCircle2
                  : unit.availability_status === 'Terbatas'
                  ? AlertCircle
                  : XCircle;
              const statusColor =
                unit.availability_status === 'Tersedia'
                  ? 'text-[#2D6A4F]'
                  : unit.availability_status === 'Terbatas'
                  ? 'text-[#B45309]'
                  : 'text-[#991B1B]';

              return (
                <div key={unit.id} className="bg-white rounded-xl border border-[#E6D5C3] p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-semibold text-[#4A3025]">
                        {unit.type_name}
                      </h3>
                      <p className="text-lg font-bold text-[#8B634B] mt-1 tabular-nums">
                        {formatRupiah(unit.price)}
                      </p>
                    </div>
                    <span className={`inline-flex items-center gap-1 text-xs font-semibold ${statusColor}`}>
                      <StatusIcon className="w-3.5 h-3.5" />
                      {unit.availability_status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#E6D5C3]/70 text-xs text-[#4A3025]/85">
                    <div className="flex items-center gap-2">
                      <Maximize2 className="w-3.5 h-3.5 text-[#8B634B]" />
                      <span className="tabular-nums">Luas Tanah: {unit.land_area} m²</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Home className="w-3.5 h-3.5 text-[#8B634B]" />
                      <span className="tabular-nums">Bangunan: {unit.building_area} m²</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <BedDouble className="w-3.5 h-3.5 text-[#8B634B]" />
                      <span className="tabular-nums">{unit.bedrooms} Kamar Tidur</span>
                    </div>
                    {unit.bathrooms > 0 && (
                      <div className="flex items-center gap-2">
                        <Bath className="w-3.5 h-3.5 text-[#8B634B]" />
                        <span className="tabular-nums">{unit.bathrooms} Kamar Mandi</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Daftar Fasilitas & Lokasi Peta */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <section className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#4A3025]">
            Fasilitas Kawasan
          </h2>
          {estate.facilities.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#E6D5C3] p-6 text-sm text-[#4A3025]/70">
              Data fasilitas kawasan belum tersedia.
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-[#E6D5C3] divide-y divide-[#E6D5C3]/70">
              {estate.facilities.map((fac) => (
                <div key={fac.id} className="p-4 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#4A3025]">{fac.name}</h3>
                    <span className="text-xs text-[#8B634B] font-medium">{fac.category}</span>
                  </div>
                  {fac.description && (
                    <p className="text-xs text-[#4A3025]/75 leading-relaxed">{fac.description}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-bold text-[#4A3025]">
              Peta Area Sekitarnya
            </h2>
            <span className="text-xs font-mono-num text-[#8B634B]">
              Koordinat: {estate.latitude.toFixed(5)}, {estate.longitude.toFixed(5)}
            </span>
          </div>
          <LeafletMap
            estates={[estate]}
            selectedEstateId={estate.id}
            onSelectEstateDetail={onViewDetail}
            landmarks={nearbyLandmarks}
            radiusRings={[1000, 3000]}
            heightClass="h-[400px]"
            zoom={12}
            selectedZoom={12}
          />
          {!hasAreaGeometry && (
            <p className="text-xs text-[#4A3025]/65">
              Poligon area belum tersedia untuk perumahan ini. Radius dan landmark sekitar tetap ditampilkan.
            </p>
          )}
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#4A3025]/75">
            {hasAreaGeometry && (
              <span className="inline-flex items-center gap-2">
                <span className="w-5 border-t-2 border-dashed border-[#674B36]" />
                Batas area database
              </span>
            )}
            <span className="inline-flex items-center gap-2">
              <span className="h-0.5 w-5 bg-[#8B634B]" />
              Radius 1 km
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-5 border-t-2 border-dashed border-[#B89578]" />
              Radius 3 km
            </span>
            <span className="text-[#4A3025]/60">Jarak landmark merupakan estimasi garis lurus.</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {nearbyLandmarks.map((landmark) => (
              <div
                key={landmark.id}
                className="flex items-start justify-between gap-3 rounded-lg border border-[#E6D5C3] bg-white px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#4A3025]">{landmark.name}</p>
                  <p className="mt-0.5 text-[11px] text-[#8B634B]">{landmark.category}</p>
                </div>
                <span className="shrink-0 text-xs font-semibold tabular-nums text-[#4A3025]/75">
                  ± {landmark.distanceKm.toFixed(1)} km
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
