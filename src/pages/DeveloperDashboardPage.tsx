import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  BadgeCheck,
  Building2,
  CheckCircle2,
  Clock3,
  MapPin,
  Plus,
  RefreshCw,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../utils/api';
import { formatRupiah } from '../utils/format';
import type { PageRoute } from '../components/Navbar';

interface DeveloperDashboardPageProps {
  onNavigate: (page: PageRoute) => void;
}

interface MarketingEstate {
  id_perumahan: number;
  id_developer: number | null;
  nama_perumahan: string;
  alamat: string;
  latitude: number | null;
  longitude: number | null;
  harga_mulai: number | null;
  jumlah_unit: number;
  tipe_rumah_list: string | null;
  status_promo: string | null;
  is_featured: number;
  is_mine: boolean;
}

interface MarketingLead {
  id: number;
  nama_pembeli: string;
  email_pembeli: string;
  nama_perumahan: string;
  status: string;
  pesan?: string;
  catatan?: string;
  tanggal_survei?: string;
  jam_survei?: string;
}

interface MarketingOverview {
  developer: { id: number; name: string };
  summary: {
    total_estates: number;
    active_promos: number;
    leads_and_visits: number;
  };
  estates: MarketingEstate[];
  inquiries: MarketingLead[];
  site_visits: MarketingLead[];
}

const AREAS = ['Pangkalpinang', 'Sungailiat', 'Merawang', 'Balunijuk', 'Pagarawan'];
const PROMO_OPTIONS = ['Tersedia', 'Promo DP 0%', 'Unggulan', 'Unit Terbatas'];
const EMPTY_FORM = {
  nama_perumahan: '',
  wilayah: AREAS[0],
  alamat: '',
  latitude: '-2.1200',
  longitude: '106.1250',
  tipe_rumah: 'Tipe 36',
  harga: '200000000',
  status_promo: 'Tersedia',
};

function isPending(status: string) {
  return !['Dikonfirmasi', 'Selesai', 'Dibalas'].includes(status);
}

function StatCard({ label, value, icon: Icon }: { label: string; value: number; icon: LucideIcon }) {
  return (
    <article className="rounded-2xl border border-[#E6D5C3] bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-[#4A3025]/70">{label}</p>
          <p className="mt-2 font-display text-3xl font-bold text-[#4A3025]">{value}</p>
        </div>
        <span className="rounded-xl bg-[#F5EFE6] p-3 text-[#8B634B]"><Icon className="h-5 w-5" /></span>
      </div>
    </article>
  );
}

export function DeveloperDashboardPage({ onNavigate }: DeveloperDashboardPageProps) {
  const { user } = useAuth();
  const [overview, setOverview] = useState<MarketingOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'listings' | 'leads'>('listings');
  const [form, setForm] = useState(EMPTY_FORM);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<MarketingOverview>('/api/marketing/overview');
      setOverview(data);
    } catch (error) {
      setOverview(null);
      setNotice({
        type: 'error',
        text: error instanceof Error ? error.message : 'Gagal memuat data pemasaran.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) void loadOverview();
    else setLoading(false);
  }, [loadOverview, user]);

  const submitListing = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      await apiFetch('/api/marketing/estates', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          latitude: Number(form.latitude),
          longitude: Number(form.longitude),
          harga: Number(form.harga),
        }),
      });
      setForm(EMPTY_FORM);
      setNotice({ type: 'success', text: 'Perumahan berhasil dipublikasikan ke peta.' });
      await loadOverview();
    } catch (error) {
      setNotice({ type: 'error', text: error instanceof Error ? error.message : 'Listing gagal disimpan.' });
    } finally {
      setSaving(false);
    }
  };

  const updatePromo = async (estate: MarketingEstate, status_promo: string) => {
    setNotice(null);
    try {
      await apiFetch(`/api/marketing/estates/${estate.id_perumahan}/promo`, {
        method: 'PUT',
        body: JSON.stringify({ status_promo }),
      });
      setOverview((current) => current ? {
        ...current,
        estates: current.estates.map((item) => item.id_perumahan === estate.id_perumahan
          ? { ...item, status_promo, is_featured: status_promo === 'Unggulan' ? 1 : 0 }
          : item),
      } : current);
      setNotice({ type: 'success', text: 'Label promo berhasil diperbarui.' });
    } catch (error) {
      setNotice({ type: 'error', text: error instanceof Error ? error.message : 'Status promo gagal diperbarui.' });
    }
  };

  const updateLead = async (
    kind: 'inquiries' | 'site-visits',
    id: number,
    status: 'Dikonfirmasi' | 'Selesai',
  ) => {
    setNotice(null);
    try {
      await apiFetch(`/api/marketing/${kind}/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      setOverview((current) => {
        if (!current) return current;
        const key = kind === 'inquiries' ? 'inquiries' : 'site_visits';
        const rows = current[key].map((lead) => lead.id === id ? { ...lead, status } : lead);
        return { ...current, [key]: rows };
      });
      setNotice({ type: 'success', text: 'Status prospek berhasil diperbarui.' });
    } catch (error) {
      setNotice({ type: 'error', text: error instanceof Error ? error.message : 'Status prospek gagal diperbarui.' });
    }
  };

  if (!user) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-20 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#E6D5C3] text-[#8B634B]">
          <Building2 className="h-8 w-8" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold text-[#4A3025]">Pemasaran Digital</h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[#4A3025]/70">
          Masuk untuk memasang iklan perumahan dan mengelola prospek pemasaran.
        </p>
        <button type="button" onClick={() => onNavigate('masuk')} className="mt-6 rounded-xl bg-[#8B634B] px-5 py-3 text-sm font-semibold text-white hover:bg-[#4A3025]">
          Masuk ke Akun
        </button>
      </main>
    );
  }

  return (
    <main className="min-h-[75vh] bg-[#F5EFE6]">
      <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 lg:py-10">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#8B634B]">Portal Mitra</p>
            <h1 className="mt-1 font-display text-3xl font-bold text-[#4A3025]">Pemasaran Digital</h1>
            <p className="mt-2 text-sm text-[#4A3025]/70">
              Kelola iklan perumahan dan pantau prospek pemasaran.
            </p>
          </div>
          <button type="button" onClick={() => { setNotice(null); void loadOverview(); }} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-[#D8C1AC] bg-white px-4 py-2.5 text-sm font-medium text-[#4A3025] hover:bg-[#FFFEFC] disabled:opacity-60">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Muat Ulang
          </button>
        </header>

        {notice && (
          <div role={notice.type === 'error' ? 'alert' : 'status'} className={`mb-5 rounded-xl border px-4 py-3 text-sm ${notice.type === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-green-200 bg-green-50 text-green-800'}`}>
            {notice.text}
          </div>
        )}

        {overview && (
          <>
            <section className="mb-7 grid gap-4 md:grid-cols-3">
              <StatCard label="Total Perumahan Dipasarkan" value={overview.summary.total_estates} icon={Building2} />
              <StatCard label="Jumlah Promo Aktif" value={overview.summary.active_promos} icon={BadgeCheck} />
              <StatCard label="Total Prospek / Survei" value={overview.summary.leads_and_visits} icon={Users} />
            </section>

            <div className="mb-5 flex gap-2 border-b border-[#D8C1AC]">
              <button type="button" onClick={() => setActiveTab('listings')} className={`border-b-2 px-4 py-3 text-sm font-semibold ${activeTab === 'listings' ? 'border-[#8B634B] text-[#4A3025]' : 'border-transparent text-[#4A3025]/60'}`}>
                Perumahan Dipasarkan
              </button>
              <button type="button" onClick={() => setActiveTab('leads')} className={`border-b-2 px-4 py-3 text-sm font-semibold ${activeTab === 'leads' ? 'border-[#8B634B] text-[#4A3025]' : 'border-transparent text-[#4A3025]/60'}`}>
                Inquiry & Survei
              </button>
            </div>

            {activeTab === 'listings' ? (
              <div className="grid items-start gap-6 lg:grid-cols-[minmax(300px,0.8fr)_minmax(0,1.2fr)]">
                <form onSubmit={submitListing} className="space-y-4 rounded-2xl border border-[#E6D5C3] bg-white p-5 shadow-sm">
                  <div className="mb-1 flex items-center gap-2">
                    <Plus className="h-5 w-5 text-[#8B634B]" />
                    <h2 className="font-display text-lg font-bold text-[#4A3025]">Form Pasang Iklan Perumahan Baru</h2>
                  </div>
                  <Field label="Nama perumahan" value={form.nama_perumahan} onChange={(value) => setForm({ ...form, nama_perumahan: value })} required />
                  <label className="block space-y-1.5 text-xs font-semibold text-[#4A3025]">
                    Wilayah
                    <select value={form.wilayah} onChange={(event) => setForm({ ...form, wilayah: event.target.value })} className="w-full rounded-lg border border-[#E6D5C3] bg-white px-3 py-2.5 text-sm font-normal">
                      {AREAS.map((area) => <option key={area}>{area}</option>)}
                    </select>
                  </label>
                  <Field label="Alamat" value={form.alamat} onChange={(value) => setForm({ ...form, alamat: value })} required />
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Latitude" type="number" step="any" value={form.latitude} onChange={(value) => setForm({ ...form, latitude: value })} required />
                    <Field label="Longitude" type="number" step="any" value={form.longitude} onChange={(value) => setForm({ ...form, longitude: value })} required />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Tipe rumah" value={form.tipe_rumah} onChange={(value) => setForm({ ...form, tipe_rumah: value })} required />
                    <Field label="Harga (Rp)" type="number" min="1" value={form.harga} onChange={(value) => setForm({ ...form, harga: value })} required />
                  </div>
                  <label className="block space-y-1.5 text-xs font-semibold text-[#4A3025]">
                    Label promo
                    <select value={form.status_promo} onChange={(event) => setForm({ ...form, status_promo: event.target.value })} className="w-full rounded-lg border border-[#E6D5C3] bg-white px-3 py-2.5 text-sm font-normal">
                      {PROMO_OPTIONS.map((status) => <option key={status}>{status}</option>)}
                    </select>
                  </label>
                  <button type="submit" disabled={saving} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#8B634B] px-4 py-3 text-sm font-semibold text-white hover:bg-[#4A3025] disabled:opacity-60">
                    <Plus className="h-4 w-4" /> {saving ? 'Menyimpan…' : 'Publikasikan ke Peta'}
                  </button>
                </form>

                <section className="overflow-hidden rounded-2xl border border-[#E6D5C3] bg-white shadow-sm">
                  <div className="border-b border-[#E6D5C3] px-5 py-4">
                    <h2 className="font-display text-lg font-bold text-[#4A3025]">Daftar Perumahan Dipasarkan</h2>
                  </div>
                  {overview.estates.length === 0 ? (
                    <p className="p-6 text-sm text-[#4A3025]/65">Belum ada data perumahan.</p>
                  ) : (
                    <div className="max-h-[720px] divide-y divide-[#E6D5C3]/70 overflow-y-auto">
                      {overview.estates.map((estate) => (
                        <article key={estate.id_perumahan} className="p-5">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h3 className="font-semibold text-[#4A3025]">{estate.nama_perumahan}</h3>
                              <p className="mt-1 flex items-start gap-1 text-xs text-[#4A3025]/65">
                                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {estate.alamat || 'Alamat belum tersedia'}
                              </p>
                              <p className="mt-2 text-xs text-[#8B634B]">
                                {estate.tipe_rumah_list || 'Tipe belum tersedia'} · mulai {formatRupiah(estate.harga_mulai || 0)}
                              </p>
                            </div>
                            {(estate.is_featured || (estate.status_promo && estate.status_promo !== 'Tersedia')) && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#F5E7C5] px-3 py-1 text-xs font-semibold text-[#725016]">
                                <BadgeCheck className="h-3.5 w-3.5" /> {estate.is_featured ? 'Unggulan' : estate.status_promo}
                              </span>
                            )}
                          </div>
                          <label className="mt-4 flex flex-wrap items-center gap-2 text-xs font-medium text-[#4A3025]/70">
                            Status promo
                            <select
                              value={estate.is_featured ? 'Unggulan' : estate.status_promo || 'Tersedia'}
                              disabled={!estate.is_mine}
                              onChange={(event) => void updatePromo(estate, event.target.value)}
                              className="rounded-lg border border-[#E6D5C3] bg-white px-3 py-2 text-sm text-[#4A3025] disabled:cursor-not-allowed disabled:bg-[#F5EFE6] disabled:opacity-60"
                            >
                              {PROMO_OPTIONS.map((status) => <option key={status}>{status}</option>)}
                            </select>
                            {!estate.is_mine && <span className="text-[11px]">Promo hanya dapat diubah pemilik listing.</span>}
                          </label>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            ) : (
              <div className="grid gap-6 lg:grid-cols-2">
                <LeadList
                  title="Inquiry Calon Pembeli"
                  empty="Belum ada inquiry untuk listing Anda."
                  items={overview.inquiries}
                  onUpdate={(id, status) => updateLead('inquiries', id, status)}
                  isVisit={false}
                />
                <LeadList
                  title="Jadwal Survei Lokasi"
                  empty="Belum ada jadwal survei untuk listing Anda."
                  items={overview.site_visits}
                  onUpdate={(id, status) => updateLead('site-visits', id, status)}
                  isVisit
                />
              </div>
            )}
          </>
        )}

        {loading && <div className="rounded-2xl border border-[#E6D5C3] bg-white p-8 text-center text-sm text-[#4A3025]/65">Memuat data pemasaran…</div>}
      </div>
    </main>
  );
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  required = false,
  min,
  step,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
  min?: string;
  step?: string;
}) {
  return (
    <label className="block space-y-1.5 text-xs font-semibold text-[#4A3025]">
      {label}
      <input type={type} value={value} onChange={(event) => onChange(event.target.value)} required={required} min={min} step={step} className="w-full rounded-lg border border-[#E6D5C3] bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-[#8B634B] focus:ring-2 focus:ring-[#8B634B]/10" />
    </label>
  );
}

function LeadList({
  title,
  empty,
  items,
  onUpdate,
  isVisit,
}: {
  title: string;
  empty: string;
  items: MarketingLead[];
  onUpdate: (id: number, status: 'Dikonfirmasi' | 'Selesai') => void;
  isVisit: boolean;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-[#E6D5C3] bg-white shadow-sm">
      <div className="border-b border-[#E6D5C3] px-5 py-4">
        <h2 className="font-display text-lg font-bold text-[#4A3025]">{title}</h2>
      </div>
      {items.length === 0 ? <p className="p-6 text-sm text-[#4A3025]/65">{empty}</p> : (
        <div className="divide-y divide-[#E6D5C3]/70">
          {items.map((item) => (
            <article key={item.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-[#4A3025]">{item.nama_pembeli}</h3>
                  <p className="mt-1 text-xs text-[#4A3025]/70">{item.email_pembeli}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${item.status === 'Selesai' ? 'bg-green-50 text-green-800' : item.status === 'Dikonfirmasi' ? 'bg-blue-50 text-blue-800' : 'bg-amber-50 text-amber-800'}`}>
                  {item.status || 'Menunggu'}
                </span>
              </div>
              <p className="mt-3 text-sm font-medium text-[#4A3025]">{item.nama_perumahan}</p>
              {isVisit && (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-[#8B634B]">
                  <Clock3 className="h-3.5 w-3.5" /> {item.tanggal_survei || 'Tanggal belum tersedia'} · {item.jam_survei || 'Jam belum tersedia'}
                </p>
              )}
              <p className="mt-2 whitespace-pre-wrap text-sm text-[#4A3025]/75">{isVisit ? item.catatan || 'Tidak ada catatan tambahan.' : item.pesan || 'Tidak ada pesan.'}</p>
              {isPending(item.status) && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" onClick={() => onUpdate(item.id, 'Dikonfirmasi')} className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B634B] px-3 py-2 text-xs font-semibold text-white hover:bg-[#4A3025]">
                    <CheckCircle2 className="h-4 w-4" /> {isVisit ? 'Konfirmasi Jadwal' : 'Tindak Lanjuti'}
                  </button>
                  <button type="button" onClick={() => onUpdate(item.id, 'Selesai')} className="rounded-lg border border-[#D8C1AC] px-3 py-2 text-xs font-semibold text-[#4A3025] hover:bg-[#F5EFE6]">
                    Tandai Selesai
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
