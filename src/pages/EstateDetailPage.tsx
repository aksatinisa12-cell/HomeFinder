import { FormEvent, useState, useEffect } from 'react';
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
  CalendarDays,
  Calculator,
  Check,
} from 'lucide-react';
import { EstateDetail, HousingEstate, SiteVisit } from '../types';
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

const VISIT_TIMES = ['09:00', '13:00', '15:30'];
const MORTGAGE_TERMS = [5, 10, 15, 20];
const PROFILE_PREFERENCES_PREFIX = 'homefinder_profile_preferences_';

function getBudgetRange(userId: number | undefined): { label: string; min: number; max: number } | null {
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(`${PROFILE_PREFERENCES_PREFIX}${userId}`);
    if (!raw) return null;
    const preferences = JSON.parse(raw) as { budget?: unknown };
    if (preferences.budget === '< Rp 200 Juta') return { label: '< Rp 200 Juta', min: 0, max: 200_000_000 };
    if (preferences.budget === 'Rp 200 – 350 Juta') {
      return { label: 'Rp 200 – 350 Juta', min: 200_000_000, max: 350_000_000 };
    }
    if (preferences.budget === '> Rp 350 Juta') {
      return { label: '> Rp 350 Juta', min: 350_000_000, max: Number.POSITIVE_INFINITY };
    }
  } catch {
    return null;
  }
  return null;
}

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
  const [selectedUnitId, setSelectedUnitId] = useState<number | null>(null);
  const [mortgageType, setMortgageType] = useState<'flpp' | 'commercial'>('flpp');
  const [downPaymentPercent, setDownPaymentPercent] = useState(20);
  const [tenorYears, setTenorYears] = useState(20);
  const [showVisitForm, setShowVisitForm] = useState(false);
  const [visitDate, setVisitDate] = useState('');
  const [visitTime, setVisitTime] = useState(VISIT_TIMES[0]);
  const [visitNote, setVisitNote] = useState('');
  const [visitSubmitting, setVisitSubmitting] = useState(false);
  const [visitMessage, setVisitMessage] = useState('');
  const [visitError, setVisitError] = useState('');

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
    setShowVisitForm(false);
    setVisitMessage('');
    setVisitError('');
    setSelectedUnitId(null);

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
  const nearbyLandmarks = getNearestBangkaLandmarks(estate.latitude, estate.longitude, 50);
  const hasAreaGeometry = parseBangkaAreaGeometry(estate.area_sekitar_geojson) !== null;
  const selectedUnit = estate.units.find((unit) => unit.id === selectedUnitId) ?? estate.units[0];
  const annualInterestRate = mortgageType === 'flpp' ? 0.05 : 0.085;
  const principal = selectedUnit
    ? selectedUnit.price * (1 - downPaymentPercent / 100)
    : 0;
  const monthlyInterestRate = annualInterestRate / 12;
  const numberOfPayments = tenorYears * 12;
  const monthlyPayment = principal > 0
    ? monthlyInterestRate === 0
      ? principal / numberOfPayments
      : (principal * monthlyInterestRate) /
        (1 - (1 + monthlyInterestRate) ** -numberOfPayments)
    : 0;
  const budgetRange = getBudgetRange(user?.id);
  const budgetMatches = Boolean(
    selectedUnit &&
      budgetRange &&
      selectedUnit.price >= budgetRange.min &&
      selectedUnit.price <= budgetRange.max,
  );
  const accessibilityCategories = [
    'Kampus',
    'Rumah sakit',
    'Sekolah',
    'Pasar',
    'Pusat perbelanjaan',
    'Bandara',
  ];
  const accessibilityLandmarks = accessibilityCategories
    .map((category) => nearbyLandmarks.find((landmark) => landmark.category === category))
    .filter((landmark): landmark is (typeof nearbyLandmarks)[number] => Boolean(landmark));
  const accessibilityScore = accessibilityCategories.reduce((total, category) => {
    const nearest = nearbyLandmarks
      .filter((landmark) => landmark.category === category)
      .reduce<number | null>(
        (distance, landmark) => distance === null ? landmark.distanceKm : Math.min(distance, landmark.distanceKm),
        null,
      );
    return total + (nearest === null ? 0 : (10 / accessibilityCategories.length) * Math.max(0, 1 - nearest / 15));
  }, 0);
  const accessibilityLabel = accessibilityScore >= 8
    ? 'Sangat Strategis'
    : accessibilityScore >= 6
      ? 'Strategis'
      : 'Cukup Strategis';

  const handleVisitSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setVisitMessage('');
    setVisitError('');
    if (!user) {
      onRequireAuth();
      return;
    }

    setVisitSubmitting(true);
    try {
      const response = await apiFetch<{ message: string; visit: SiteVisit }>('/api/site-visits', {
        method: 'POST',
        body: JSON.stringify({
          id_user: user.id,
          id_perumahan: estate.id,
          tanggal_survei: visitDate,
          jam_survei: visitTime,
          catatan: visitNote.trim(),
        }),
      });
      setVisitMessage(`${response.message} Status: ${response.visit.status}.`);
      setVisitNote('');
      setShowVisitForm(false);
    } catch (submitError) {
      setVisitError(submitError instanceof Error ? submitError.message : 'Gagal mengajukan jadwal survei.');
    } finally {
      setVisitSubmitting(false);
    }
  };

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

          <div className="grid gap-3 pt-4 border-t border-[#E6D5C3]/70 sm:grid-cols-2">
            <button
              type="button"
              onClick={handleToggleFavorite}
              disabled={favLoading}
              className={`sm:col-span-2 w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg border transition-colors cursor-pointer ${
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
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  onRequireAuth();
                  return;
                }
                setShowVisitForm((open) => !open);
                setVisitError('');
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold border border-[#8B634B] text-[#8B634B] bg-white rounded-lg hover:bg-[#F5EFE6] transition-colors cursor-pointer"
            >
              <CalendarDays className="w-4 h-4" />
              Jadwalkan Survei Lokasi
            </button>
          </div>
        </div>
      </div>

      {visitMessage && (
        <div role="status" className="flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <Check className="mt-0.5 h-4 w-4 shrink-0" />
          {visitMessage}
        </div>
      )}
      {visitError && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {visitError}
        </div>
      )}
      {showVisitForm && (
        <section className="rounded-2xl border border-[#E6D5C3] bg-white p-6 shadow-sm sm:p-7">
          <div className="mb-5">
            <h2 className="font-display text-xl font-bold text-[#4A3025]">Jadwalkan Survei Lokasi</h2>
            <p className="mt-1 text-sm text-[#4A3025]/65">
              Pilih waktu kunjungan. Pengajuan akan berstatus Menunggu Konfirmasi.
            </p>
          </div>
          <form onSubmit={handleVisitSubmit} className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="visit-date" className="text-sm font-semibold text-[#4A3025]">Tanggal Survei</label>
              <input
                id="visit-date"
                type="date"
                required
                min={new Date().toISOString().slice(0, 10)}
                value={visitDate}
                onChange={(event) => setVisitDate(event.target.value)}
                className="w-full rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 px-3.5 py-2.5 text-sm outline-none focus:border-[#8B634B]"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="visit-time" className="text-sm font-semibold text-[#4A3025]">Jam Kunjungan (WIB)</label>
              <select
                id="visit-time"
                required
                value={visitTime}
                onChange={(event) => setVisitTime(event.target.value)}
                className="w-full rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 px-3.5 py-2.5 text-sm outline-none focus:border-[#8B634B]"
              >
                {VISIT_TIMES.map((time) => <option key={time} value={time}>{time} WIB</option>)}
              </select>
            </div>
            <div className="space-y-1.5 md:col-span-2">
              <label htmlFor="visit-note" className="text-sm font-semibold text-[#4A3025]">Catatan Tambahan</label>
              <textarea
                id="visit-note"
                rows={3}
                maxLength={2000}
                value={visitNote}
                onChange={(event) => setVisitNote(event.target.value)}
                placeholder="Tuliskan kebutuhan atau catatan untuk pengembang (opsional)"
                className="w-full resize-y rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 px-3.5 py-2.5 text-sm outline-none focus:border-[#8B634B]"
              />
            </div>
            <div className="flex flex-wrap gap-3 md:col-span-2">
              <button
                type="submit"
                disabled={visitSubmitting}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#8B634B] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A3025] disabled:opacity-60"
              >
                <CalendarDays className="h-4 w-4" />
                {visitSubmitting ? 'Mengirim Pengajuan…' : 'Ajukan Jadwal Survei'}
              </button>
              <button
                type="button"
                onClick={() => setShowVisitForm(false)}
                className="rounded-lg border border-[#E6D5C3] px-5 py-2.5 text-sm font-semibold text-[#4A3025] hover:bg-[#F5EFE6]"
              >
                Batal
              </button>
            </div>
          </form>
        </section>
      )}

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

      <section className="space-y-5 rounded-2xl border border-[#E6D5C3] bg-white p-6 shadow-sm sm:p-7">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F5EFE6] text-[#8B634B]">
            <Calculator className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-2xl font-bold text-[#4A3025]">Simulasi Cicilan KPR</h2>
            <p className="mt-1 text-sm text-[#4A3025]/70">
              Estimasi ilustratif berdasarkan harga tipe unit dan suku bunga yang dipilih.
            </p>
          </div>
        </div>

        {estate.units.length === 0 ? (
          <p className="rounded-xl bg-[#F5EFE6]/60 p-4 text-sm text-[#4A3025]/75">
            Simulasi belum tersedia karena tipe unit dan harga perumahan ini belum tercatat.
          </p>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="mortgage-unit" className="text-sm font-semibold text-[#4A3025]">Tipe Unit</label>
                <select
                  id="mortgage-unit"
                  value={selectedUnit?.id ?? ''}
                  onChange={(event) => setSelectedUnitId(Number(event.target.value))}
                  className="w-full rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 px-3.5 py-2.5 text-sm outline-none focus:border-[#8B634B]"
                >
                  {estate.units.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.type_name} — {formatRupiah(unit.price)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="mortgage-type" className="text-sm font-semibold text-[#4A3025]">Jenis KPR</label>
                <select
                  id="mortgage-type"
                  value={mortgageType}
                  onChange={(event) => setMortgageType(event.target.value as 'flpp' | 'commercial')}
                  className="w-full rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 px-3.5 py-2.5 text-sm outline-none focus:border-[#8B634B]"
                >
                  <option value="flpp">Subsidi FLPP — 5% fixed</option>
                  <option value="commercial">Komersial — 8,5%</option>
                </select>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="mortgage-dp" className="text-sm font-semibold text-[#4A3025]">Uang Muka (DP)</label>
                  <span className="text-sm font-bold tabular-nums text-[#8B634B]">{downPaymentPercent}%</span>
                </div>
                <input
                  id="mortgage-dp"
                  type="range"
                  min="5"
                  max="80"
                  step="1"
                  value={downPaymentPercent}
                  onChange={(event) => setDownPaymentPercent(Number(event.target.value))}
                  className="w-full accent-[#8B634B]"
                />
                <div className="flex justify-between text-xs text-[#4A3025]/55">
                  <span>5%</span><span>{selectedUnit ? formatRupiah(selectedUnit.price * downPaymentPercent / 100) : '—'}</span><span>80%</span>
                </div>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="mortgage-tenor" className="text-sm font-semibold text-[#4A3025]">Tenor</label>
                <select
                  id="mortgage-tenor"
                  value={tenorYears}
                  onChange={(event) => setTenorYears(Number(event.target.value))}
                  className="w-full rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 px-3.5 py-2.5 text-sm outline-none focus:border-[#8B634B]"
                >
                  {MORTGAGE_TERMS.map((years) => <option key={years} value={years}>{years} tahun</option>)}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[#E6D5C3] bg-[#F5EFE6]/55 p-4">
                <p className="text-xs text-[#4A3025]/65">Estimasi Cicilan per Bulan</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-[#8B634B]">{formatRupiah(monthlyPayment)}</p>
              </div>
              <div className="rounded-xl border border-[#E6D5C3] bg-[#F5EFE6]/55 p-4">
                <p className="text-xs text-[#4A3025]/65">Total Pinjaman Pokok</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-[#4A3025]">{formatRupiah(principal)}</p>
              </div>
              <div className={`rounded-xl border p-4 ${
                !budgetRange
                  ? 'border-[#E6D5C3] bg-white'
                  : budgetMatches
                    ? 'border-green-200 bg-green-50'
                    : 'border-amber-200 bg-amber-50'
              }`}>
                <p className="text-xs text-[#4A3025]/65">Kecocokan Anggaran Profil</p>
                <p className="mt-1 text-sm font-bold text-[#4A3025]">
                  {!budgetRange
                    ? 'Atur anggaran di halaman Profil'
                    : budgetMatches
                      ? `Sesuai (${budgetRange.label})`
                      : `Di luar rentang ${budgetRange.label}`}
                </p>
              </div>
            </div>
            <p className="text-xs leading-5 text-[#4A3025]/55">
              Estimasi memakai metode anuitas dengan bunga tetap sesuai simulasi; belum termasuk biaya administrasi, asuransi, pajak, dan ketentuan bank.
            </p>
          </>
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
          <div className="rounded-xl border border-[#E6D5C3] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#8B634B]">Skor Aksesibilitas Lokasi</p>
                <p className="mt-1 font-display text-2xl font-bold text-[#4A3025]">
                  {accessibilityScore.toFixed(1)} <span className="text-base font-medium text-[#4A3025]/55">/ 10</span>
                </p>
              </div>
              <span className="rounded-full bg-[#F5EFE6] px-3 py-1.5 text-sm font-semibold text-[#8B634B]">
                {accessibilityLabel}
              </span>
            </div>
            <p className="mt-2 text-xs text-[#4A3025]/60">
              Skor estimasi berbasis jarak garis lurus ke fasilitas dan landmark terdekat; bukan waktu tempuh.
            </p>
          </div>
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
            {accessibilityLandmarks.map((landmark) => (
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
