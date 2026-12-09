import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  LayoutDashboard,
  Building2,
  MapPin,
  Home,
  Sparkles,
  Users,
  MessageSquare,
  LogOut,
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { Developer, HousingEstate, HouseUnit, Facility, User, Inquiry } from '../types';
import { apiFetch } from '../utils/api';
import { formatRupiah, formatTanggalIndonesia } from '../utils/format';
import { useAuth } from '../context/AuthContext';
import { DeveloperAccountLinkManager } from '../components/DeveloperAccountLinkManager';

type AdminTab =
  | 'beranda'
  | 'pengembang'
  | 'perumahan'
  | 'unit'
  | 'fasilitas'
  | 'pengguna'
  | 'pertanyaan';

interface AdminDashboardPageProps {
  onExitAdmin: () => void;
  onLogoutDone: () => void;
}

const IMAGE_PRESETS = [
  { label: 'Hunian Tropis Kemang', value: '/src/assets/images/estate_asri_kemang_1796052076074.jpg' },
  { label: 'Klaster Perbukitan Dago', value: '/src/assets/images/estate_dago_hillside_1796052075726.jpg' },
  { label: 'Hunian Jawa Modern Jogja', value: '/src/assets/images/estate_jogja_serene_1796052076379.jpg' },
  { label: 'Rumah Bandar BSD Avenue', value: '/src/assets/images/estate_bsd_avenue_1796052076568.jpg' },
  { label: 'Rumah Keluarga Surabaya', value: '/src/assets/images/estate_citraland_bay_1796052077344.jpg' },
  { label: 'Resor Kawasan Hijau', value: '/src/assets/images/hero_modern_residence_1796052075630.jpg' },
];

export function AdminDashboardPage({ onExitAdmin, onLogoutDone }: AdminDashboardPageProps) {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('beranda');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [developers, setDevelopers] = useState<Developer[]>([]);
  const [estates, setEstates] = useState<HousingEstate[]>([]);
  const [units, setUnits] = useState<HouseUnit[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);

  const [modalMode, setModalMode] = useState<'tambah' | 'ubah' | 'lihat' | 'hapus' | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<Record<string, unknown> | null>(null);
  const [formState, setFormState] = useState<Record<string, string | number | boolean>>({});
  const [submitting, setSubmitting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [devData, estData, unitData, facData, usrData, inqData] = await Promise.all([
        apiFetch<Developer[]>('/api/admin/developers'),
        apiFetch<HousingEstate[]>('/api/admin/estates'),
        apiFetch<HouseUnit[]>('/api/admin/units'),
        apiFetch<Facility[]>('/api/admin/facilities'),
        apiFetch<User[]>('/api/admin/users'),
        apiFetch<Inquiry[]>('/api/admin/inquiries'),
      ]);
      setDevelopers(devData);
      setEstates(estData);
      setUnits(unitData);
      setFacilities(facData);
      setUsers(usrData);
      setInquiries(inqData);
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal memuat data dashboard admin.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAll();
    }
  }, [user, loadAll]);

  const handleTabSwitch = (tab: AdminTab) => {
    setActiveTab(tab);
    setSearchTerm('');
    setNotice(null);
  };

  const handleLogout = async () => {
    await logout();
    onLogoutDone();
  };

  const openTambah = () => {
    setSelectedRecord(null);
    setModalMode('tambah');
    if (activeTab === 'pengembang') {
      setFormState({ name: '', phone: '', email: '', address: '', description: '' });
    } else if (activeTab === 'perumahan') {
      setFormState({
        developer_id: developers[0]?.id || '',
        name: '',
        address: '',
        city: '',
        description: '',
        latitude: -6.25,
        longitude: 106.8,
        image_url: IMAGE_PRESETS[0].value,
        is_featured: true,
      });
    } else if (activeTab === 'unit') {
      setFormState({
        estate_id: estates[0]?.id || '',
        type_name: '',
        price: 850000000,
        land_area: 90,
        building_area: 60,
        bedrooms: 3,
        bathrooms: 2,
        availability_status: 'Tersedia',
        stock: 5,
      });
    } else if (activeTab === 'fasilitas') {
      setFormState({
        estate_id: estates[0]?.id || '',
        name: '',
        category: 'Keamanan',
        description: '',
      });
    } else if (activeTab === 'pengguna') {
      setFormState({
        full_name: '',
        email: '',
        phone: '',
        password: '',
        role: 'pengguna',
      });
    }
  };

  const openEdit = (record: Record<string, unknown>) => {
    setSelectedRecord(record);
    setModalMode('ubah');
    setFormState({
      ...(record as Record<string, string | number | boolean>),
      is_featured: Boolean(record.is_featured),
      password: '',
    });
  };

  const openView = (record: Record<string, unknown>) => {
    setSelectedRecord(record);
    setModalMode('lihat');
  };

  const openDelete = (record: Record<string, unknown>) => {
    setSelectedRecord(record);
    setModalMode('hapus');
  };

  const closeModal = () => {
    setModalMode(null);
    setSelectedRecord(null);
  };

  const endpointForTab = (tab: AdminTab): string => {
    switch (tab) {
      case 'pengembang':
        return '/api/admin/developers';
      case 'perumahan':
        return '/api/admin/estates';
      case 'unit':
        return '/api/admin/units';
      case 'fasilitas':
        return '/api/admin/facilities';
      case 'pengguna':
        return '/api/admin/users';
      case 'pertanyaan':
        return '/api/admin/inquiries';
      default:
        return '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const base = endpointForTab(activeTab);
    if (!base) return;
    setSubmitting(true);
    setNotice(null);

    try {
      if (modalMode === 'tambah') {
        const res = await apiFetch<{ message: string }>(base, {
          method: 'POST',
          body: JSON.stringify(formState),
        });
        setNotice({ type: 'ok', text: res.message });
      } else if (modalMode === 'ubah' && selectedRecord) {
        const res = await apiFetch<{ message: string }>(`${base}/${selectedRecord.id}`, {
          method: 'PUT',
          body: JSON.stringify(formState),
        });
        setNotice({ type: 'ok', text: res.message });
      }
      closeModal();
      await loadAll();
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan data.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    const base = endpointForTab(activeTab);
    if (!base || !selectedRecord) return;
    setSubmitting(true);
    setNotice(null);

    try {
      const res = await apiFetch<{ message: string }>(`${base}/${selectedRecord.id}`, {
        method: 'DELETE',
      });
      setNotice({ type: 'ok', text: res.message });
      closeModal();
      await loadAll();
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menghapus data.',
      });
      closeModal();
    } finally {
      setSubmitting(false);
    }
  };

  const filteredData = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const match = (fields: Array<unknown>) =>
      !q || fields.some((f) => String(f ?? '').toLowerCase().includes(q));

    return {
      developers: developers.filter((d) => match([d.name, d.email, d.phone, d.address])),
      estates: estates.filter((e) => match([e.name, e.city, e.address, e.developer_name])),
      units: units.filter((u) => match([u.type_name, u.estate_name, u.availability_status])),
      facilities: facilities.filter((f) => match([f.name, f.category, f.estate_name])),
      users: users.filter((u) => match([u.full_name, u.email, u.phone, u.role])),
      inquiries: inquiries.filter((i) => match([i.sender_name, i.estate_name, i.message, i.status])),
    };
  }, [searchTerm, developers, estates, units, facilities, users, inquiries]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <p className="font-display text-2xl font-bold text-[#4A3025]">
          Akses Khusus Administrator
        </p>
        <p className="text-sm text-[#4A3025]/75">
          Halaman Dashboard Admin hanya dapat diakses oleh akun dengan peran Admin.
        </p>
        <button
          type="button"
          onClick={onExitAdmin}
          className="px-5 py-2.5 text-sm font-semibold bg-[#8B634B] text-white rounded-lg cursor-pointer"
        >
          Kembali ke Beranda
        </button>
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'beranda', label: 'Beranda Admin', icon: LayoutDashboard },
    { id: 'pengembang', label: 'Data Pengembang', icon: Building2 },
    { id: 'perumahan', label: 'Data Perumahan', icon: MapPin },
    { id: 'unit', label: 'Data Unit Rumah', icon: Home },
    { id: 'fasilitas', label: 'Data Fasilitas', icon: Sparkles },
    { id: 'pengguna', label: 'Data Pengguna', icon: Users },
    { id: 'pertanyaan', label: 'Data Pertanyaan', icon: MessageSquare },
  ];

  const currentTabTitle = navItems.find((i) => i.id === activeTab)?.label || 'Dashboard Admin';

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F5EFE6]">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar Navigasi Admin */}
        <aside className="lg:col-span-3 bg-white rounded-xl border border-[#E6D5C3] p-4 space-y-2">
          <div className="px-3 py-2 border-b border-[#E6D5C3]/80 mb-2">
            <p className="text-xs text-[#8B634B] font-medium">Panel Pengelolaan</p>
            <p className="font-display text-lg font-bold text-[#4A3025] truncate">{user.full_name}</p>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabSwitch(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#8B634B] text-white'
                      : 'text-[#4A3025] hover:bg-[#F5EFE6]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg text-[#991B1B] hover:bg-red-50 transition-colors cursor-pointer mt-4 border-t border-[#E6D5C3]/70 pt-3"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Keluar</span>
            </button>
          </nav>
        </aside>

        {/* Konten Utama Admin */}
        <main className="lg:col-span-9 space-y-6">
          {/* Kepala Bagian & Pencarian */}
          <div className="bg-white rounded-xl border border-[#E6D5C3] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#8B634B] font-medium">Dashboard Admin / {currentTabTitle}</p>
              <h1 className="font-display text-2xl font-bold text-[#4A3025] mt-0.5">
                {currentTabTitle}
              </h1>
            </div>

            {activeTab !== 'beranda' && (
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#8B634B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Cari data..."
                    aria-label="Cari Data"
                    className="pl-9 pr-3 py-2 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/35 text-[#4A3025] focus:outline-none focus:border-[#8B634B]"
                  />
                </div>

                {activeTab !== 'pertanyaan' && (
                  <button
                    type="button"
                    onClick={openTambah}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-[#8B634B] text-white rounded-lg hover:bg-[#4A3025] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Tambah Data
                  </button>
                )}
              </div>
            )}
          </div>

          {notice && (
            <div
              className={`px-4 py-3 rounded-xl border text-sm ${
                notice.type === 'ok'
                  ? 'bg-white border-[#2D6A4F]/40 text-[#2D6A4F]'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {notice.text}
            </div>
          )}

          {/* Ringkasan Beranda Admin */}
          {activeTab === 'beranda' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() => handleTabSwitch('pengembang')}
                  className="text-left bg-white rounded-xl border border-[#E6D5C3] p-5 hover:border-[#8B634B] transition-colors cursor-pointer"
                >
                  <p className="text-xs text-[#4A3025]/65">Total Pengembang</p>
                  <p className="font-display text-3xl font-bold text-[#8B634B] mt-1 tabular-nums">{developers.length}</p>
                </button>
                <button
                  type="button"
                  onClick={() => handleTabSwitch('perumahan')}
                  className="text-left bg-white rounded-xl border border-[#E6D5C3] p-5 hover:border-[#8B634B] transition-colors cursor-pointer"
                >
                  <p className="text-xs text-[#4A3025]/65">Total Perumahan</p>
                  <p className="font-display text-3xl font-bold text-[#8B634B] mt-1 tabular-nums">{estates.length}</p>
                </button>
                <button
                  type="button"
                  onClick={() => handleTabSwitch('unit')}
                  className="text-left bg-white rounded-xl border border-[#E6D5C3] p-5 hover:border-[#8B634B] transition-colors cursor-pointer"
                >
                  <p className="text-xs text-[#4A3025]/65">Total Unit Rumah</p>
                  <p className="font-display text-3xl font-bold text-[#8B634B] mt-1 tabular-nums">{units.length}</p>
                </button>
                <button
                  type="button"
                  onClick={() => handleTabSwitch('fasilitas')}
                  className="text-left bg-white rounded-xl border border-[#E6D5C3] p-5 hover:border-[#8B634B] transition-colors cursor-pointer"
                >
                  <p className="text-xs text-[#4A3025]/65">Total Fasilitas</p>
                  <p className="font-display text-3xl font-bold text-[#8B634B] mt-1 tabular-nums">{facilities.length}</p>
                </button>
                <button
                  type="button"
                  onClick={() => handleTabSwitch('pengguna')}
                  className="text-left bg-white rounded-xl border border-[#E6D5C3] p-5 hover:border-[#8B634B] transition-colors cursor-pointer"
                >
                  <p className="text-xs text-[#4A3025]/65">Total Pengguna</p>
                  <p className="font-display text-3xl font-bold text-[#8B634B] mt-1 tabular-nums">{users.length}</p>
                </button>
                <button
                  type="button"
                  onClick={() => handleTabSwitch('pertanyaan')}
                  className="text-left bg-white rounded-xl border border-[#E6D5C3] p-5 hover:border-[#8B634B] transition-colors cursor-pointer"
                >
                  <p className="text-xs text-[#4A3025]/65">Pertanyaan Masuk</p>
                  <p className="font-display text-3xl font-bold text-[#8B634B] mt-1 tabular-nums">{inquiries.length}</p>
                </button>
              </div>

              <div className="bg-white rounded-xl border border-[#E6D5C3] p-6 space-y-3">
                <h2 className="font-display text-xl font-bold text-[#4A3025]">
                  Pertanyaan Terbaru yang Menunggu Tanggapan
                </h2>
                {inquiries.length === 0 ? (
                  <p className="text-sm text-[#4A3025]/70">Belum ada pertanyaan masuk.</p>
                ) : (
                  <div className="divide-y divide-[#E6D5C3]/70">
                    {inquiries.slice(0, 5).map((inq) => (
                      <div key={inq.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#4A3025]">
                            {inq.sender_name} · <span className="text-[#8B634B]">{inq.estate_name}</span>
                          </p>
                          <p className="text-xs text-[#4A3025]/75 line-clamp-1">{inq.message}</p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className={`text-xs font-semibold ${inq.status === 'Dibalas' ? 'text-[#2D6A4F]' : 'text-[#B45309]'}`}>
                            {inq.status}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleTabSwitch('pertanyaan')}
                            className="text-xs font-semibold text-[#8B634B] hover:text-[#4A3025] cursor-pointer"
                          >
                            Kelola
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tabel Data Pengembang */}
          {activeTab === 'pengembang' && (
            <>
              <DeveloperAccountLinkManager />
              <DataTable
                loading={loading}
                headers={['Nama Pengembang', 'Telepon', 'Email', 'Alamat', 'Aksi']}
                emptyText="Data pengembang tidak ditemukan."
                rows={filteredData.developers.map((dev) => (
                  <tr key={dev.id} className="hover:bg-[#F5EFE6]/50">
                    <td className="px-4 py-3 font-medium text-[#4A3025]">{dev.name}</td>
                    <td className="px-4 py-3 tabular-nums text-[#4A3025]/80">{dev.phone}</td>
                    <td className="px-4 py-3 text-[#4A3025]/80">{dev.email}</td>
                    <td className="px-4 py-3 text-[#4A3025]/75 max-w-[220px] truncate">{dev.address}</td>
                    <td className="px-4 py-3">
                      <RowActions
                        onView={() => openView(dev as unknown as Record<string, unknown>)}
                        onEdit={() => openEdit(dev as unknown as Record<string, unknown>)}
                        onDelete={() => openDelete(dev as unknown as Record<string, unknown>)}
                      />
                    </td>
                  </tr>
                ))}
              />
            </>
          )}

          {/* Tabel Data Perumahan */}
          {activeTab === 'perumahan' && (
            <DataTable
              loading={loading}
              headers={['Nama Perumahan', 'Kota', 'Pengembang', 'Koordinat', 'Aksi']}
              emptyText="Data perumahan tidak ditemukan."
              rows={filteredData.estates.map((est) => (
                <tr key={est.id} className="hover:bg-[#F5EFE6]/50">
                  <td className="px-4 py-3 font-medium text-[#4A3025]">{est.name}</td>
                  <td className="px-4 py-3 text-[#4A3025]/80">{est.city}</td>
                  <td className="px-4 py-3 text-[#4A3025]/80">{est.developer_name}</td>
                  <td className="px-4 py-3 font-mono-num text-xs text-[#8B634B]">
                    {est.latitude.toFixed(4)}, {est.longitude.toFixed(4)}
                  </td>
                  <td className="px-4 py-3">
                    <RowActions
                      onView={() => openView(est as unknown as Record<string, unknown>)}
                      onEdit={() => openEdit(est as unknown as Record<string, unknown>)}
                      onDelete={() => openDelete(est as unknown as Record<string, unknown>)}
                    />
                  </td>
                </tr>
              ))}
            />
          )}

          {/* Tabel Data Unit Rumah */}
          {activeTab === 'unit' && (
            <DataTable
              loading={loading}
              headers={['Tipe Unit', 'Perumahan', 'Harga', 'LT / LB', 'Status', 'Aksi']}
              emptyText="Data unit rumah tidak ditemukan."
              rows={filteredData.units.map((u) => (
                <tr key={u.id} className="hover:bg-[#F5EFE6]/50">
                  <td className="px-4 py-3 font-medium text-[#4A3025]">{u.type_name}</td>
                  <td className="px-4 py-3 text-[#4A3025]/80">{u.estate_name}</td>
                  <td className="px-4 py-3 font-semibold text-[#8B634B] tabular-nums">{formatRupiah(u.price)}</td>
                  <td className="px-4 py-3 tabular-nums text-xs text-[#4A3025]/80">
                    {u.land_area} m² / {u.building_area} m²
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-[#4A3025]">{u.availability_status}</td>
                  <td className="px-4 py-3">
                    <RowActions
                      onView={() => openView(u as unknown as Record<string, unknown>)}
                      onEdit={() => openEdit(u as unknown as Record<string, unknown>)}
                      onDelete={() => openDelete(u as unknown as Record<string, unknown>)}
                    />
                  </td>
                </tr>
              ))}
            />
          )}

          {/* Tabel Data Fasilitas */}
          {activeTab === 'fasilitas' && (
            <DataTable
              loading={loading}
              headers={['Nama Fasilitas', 'Kategori', 'Perumahan', 'Aksi']}
              emptyText="Data fasilitas tidak ditemukan."
              rows={filteredData.facilities.map((fac) => (
                <tr key={fac.id} className="hover:bg-[#F5EFE6]/50">
                  <td className="px-4 py-3 font-medium text-[#4A3025]">{fac.name}</td>
                  <td className="px-4 py-3 text-[#8B634B] text-xs font-medium">{fac.category}</td>
                  <td className="px-4 py-3 text-[#4A3025]/80">{fac.estate_name}</td>
                  <td className="px-4 py-3">
                    <RowActions
                      onView={() => openView(fac as unknown as Record<string, unknown>)}
                      onEdit={() => openEdit(fac as unknown as Record<string, unknown>)}
                      onDelete={() => openDelete(fac as unknown as Record<string, unknown>)}
                    />
                  </td>
                </tr>
              ))}
            />
          )}

          {/* Tabel Data Pengguna */}
          {activeTab === 'pengguna' && (
            <DataTable
              loading={loading}
              headers={['Nama Lengkap', 'Email', 'Telepon', 'Peran', 'Aksi']}
              emptyText="Data pengguna tidak ditemukan."
              rows={filteredData.users.map((u) => (
                <tr key={u.id} className="hover:bg-[#F5EFE6]/50">
                  <td className="px-4 py-3 font-medium text-[#4A3025]">{u.full_name}</td>
                  <td className="px-4 py-3 text-[#4A3025]/80">{u.email}</td>
                  <td className="px-4 py-3 tabular-nums text-[#4A3025]/80">{u.phone}</td>
                  <td className="px-4 py-3 text-xs font-semibold text-[#8B634B]">
                    {u.role === 'admin' ? 'Admin' : 'Pengguna'}
                  </td>
                  <td className="px-4 py-3">
                    <RowActions
                      onView={() => openView(u as unknown as Record<string, unknown>)}
                      onEdit={() => openEdit(u as unknown as Record<string, unknown>)}
                      onDelete={() => openDelete(u as unknown as Record<string, unknown>)}
                    />
                  </td>
                </tr>
              ))}
            />
          )}

          {/* Tabel Data Pertanyaan */}
          {activeTab === 'pertanyaan' && (
            <DataTable
              loading={loading}
              headers={['Pengirim', 'Perumahan', 'Isi Pertanyaan', 'Status', 'Aksi']}
              emptyText="Belum ada data pertanyaan yang masuk."
              rows={filteredData.inquiries.map((inq) => (
                <tr key={inq.id} className="hover:bg-[#F5EFE6]/50">
                  <td className="px-4 py-3 font-medium text-[#4A3025]">{inq.sender_name}</td>
                  <td className="px-4 py-3 text-[#4A3025]/80">{inq.estate_name}</td>
                  <td className="px-4 py-3 text-[#4A3025]/75 max-w-[240px] truncate">{inq.message}</td>
                  <td className="px-4 py-3 text-xs font-semibold">
                    <span className={inq.status === 'Dibalas' ? 'text-[#2D6A4F]' : 'text-[#B45309]'}>
                      {inq.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <RowActions
                      onView={() => openView(inq as unknown as Record<string, unknown>)}
                      onEdit={() => openEdit(inq as unknown as Record<string, unknown>)}
                      onDelete={() => openDelete(inq as unknown as Record<string, unknown>)}
                    />
                  </td>
                </tr>
              ))}
            />
          )}
        </main>
      </div>

      {/* Modal Tambah / Ubah / Lihat / Hapus */}
      {modalMode && (
        <div className="fixed inset-0 z-50 bg-[#4A3025]/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E6D5C3] w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-[#E6D5C3] flex items-center justify-between sticky top-0 bg-white">
              <h2 className="font-display text-xl font-bold text-[#4A3025]">
                {modalMode === 'tambah' && `Tambah ${currentTabTitle}`}
                {modalMode === 'ubah' && `Ubah ${currentTabTitle}`}
                {modalMode === 'lihat' && `Lihat Detail ${currentTabTitle}`}
                {modalMode === 'hapus' && 'Konfirmasi Hapus Data'}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Tutup jendela"
                className="p-1.5 text-[#4A3025]/70 hover:text-[#4A3025] rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalMode === 'hapus' && selectedRecord && (
              <div className="p-6 space-y-5">
                <p className="text-sm text-[#4A3025]">
                  Apakah Anda yakin ingin menghapus data{' '}
                  <strong className="text-[#8B634B]">
                    {String(
                      selectedRecord.name ||
                        selectedRecord.type_name ||
                        selectedRecord.full_name ||
                        selectedRecord.sender_name ||
                        `#${selectedRecord.id}`
                    )}
                  </strong>
                  ? Tindakan ini tidak dapat dibatalkan.
                </p>
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="px-4 py-2 text-sm font-medium border border-[#E6D5C3] text-[#4A3025] rounded-lg cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleConfirmDelete}
                    className="px-4 py-2 text-sm font-semibold bg-[#991B1B] text-white rounded-lg hover:bg-red-800 cursor-pointer"
                  >
                    {submitting ? 'Menghapus...' : 'Ya, Hapus Data'}
                  </button>
                </div>
              </div>
            )}

            {modalMode === 'lihat' && selectedRecord && (
              <div className="p-6 space-y-3 text-sm">
                {Object.entries(selectedRecord).map(([key, val]) => {
                  if (key === 'password_hash') return null;
                  const labelMap: Record<string, string> = {
                    id: 'ID Data',
                    name: 'Nama',
                    phone: 'Nomor Telepon',
                    email: 'Alamat Email',
                    address: 'Alamat Lengkap',
                    city: 'Kota / Kabupaten',
                    description: 'Deskripsi',
                    developer_name: 'Nama Pengembang',
                    developer_id: 'ID Pengembang',
                    estate_name: 'Nama Perumahan',
                    estate_id: 'ID Perumahan',
                    type_name: 'Nama Tipe Unit',
                    price: 'Harga',
                    land_area: 'Luas Tanah (m²)',
                    building_area: 'Luas Bangunan (m²)',
                    bedrooms: 'Kamar Tidur',
                    bathrooms: 'Kamar Mandi',
                    availability_status: 'Status Ketersediaan',
                    stock: 'Stok Unit',
                    category: 'Kategori',
                    latitude: 'Lintang (Latitude)',
                    longitude: 'Bujur (Longitude)',
                    image_url: 'Tautan Foto',
                    is_featured: 'Rekomendasi Beranda',
                    full_name: 'Nama Lengkap',
                    role: 'Peran Akun',
                    sender_name: 'Nama Pengirim',
                    sender_email: 'Email Pengirim',
                    message: 'Isi Pertanyaan',
                    status: 'Status Tanggapan',
                    admin_reply: 'Balasan Admin / Pengembang',
                    created_at: 'Tanggal Dibuat',
                  };
                  const displayVal =
                    key === 'price'
                      ? formatRupiah(Number(val))
                      : key === 'created_at'
                      ? formatTanggalIndonesia(String(val))
                      : key === 'is_featured'
                      ? val
                        ? 'Ya'
                        : 'Tidak'
                      : String(val ?? '-');

                  return (
                    <div key={key} className="grid grid-cols-3 gap-2 py-2 border-b border-[#E6D5C3]/50">
                      <span className="font-semibold text-[#8B634B]">{labelMap[key] || key}</span>
                      <span className="col-span-2 text-[#4A3025] break-words">{displayVal}</span>
                    </div>
                  );
                })}
                <div className="pt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="px-5 py-2 text-sm font-semibold bg-[#8B634B] text-white rounded-lg cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            )}

            {(modalMode === 'tambah' || modalMode === 'ubah') && (
              <form onSubmit={handleSave} className="p-6 space-y-4">
                {activeTab === 'pengembang' && (
                  <>
                    <FormField
                      label="Nama Pengembang"
                      value={String(formState.name || '')}
                      onChange={(v) => setFormState({ ...formState, name: v })}
                      required
                    />
                    <FormField
                      label="Nomor Telepon"
                      value={String(formState.phone || '')}
                      onChange={(v) => setFormState({ ...formState, phone: v })}
                      required
                    />
                    <FormField
                      label="Alamat Email"
                      type="email"
                      value={String(formState.email || '')}
                      onChange={(v) => setFormState({ ...formState, email: v })}
                      required
                    />
                    <FormField
                      label="Alamat Kantor"
                      value={String(formState.address || '')}
                      onChange={(v) => setFormState({ ...formState, address: v })}
                      required
                    />
                    <FormTextArea
                      label="Deskripsi Pengembang"
                      value={String(formState.description || '')}
                      onChange={(v) => setFormState({ ...formState, description: v })}
                    />
                  </>
                )}

                {activeTab === 'perumahan' && (
                  <>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-[#4A3025]">Pengembang</label>
                      <select
                        required
                        value={String(formState.developer_id || '')}
                        onChange={(e) => setFormState({ ...formState, developer_id: Number(e.target.value) })}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30"
                      >
                        {developers.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <FormField
                      label="Nama Perumahan"
                      value={String(formState.name || '')}
                      onChange={(v) => setFormState({ ...formState, name: v })}
                      required
                    />
                    <FormField
                      label="Kota / Kabupaten"
                      value={String(formState.city || '')}
                      onChange={(v) => setFormState({ ...formState, city: v })}
                      required
                    />
                    <FormField
                      label="Alamat Lengkap"
                      value={String(formState.address || '')}
                      onChange={(v) => setFormState({ ...formState, address: v })}
                      required
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <FormField
                        label="Latitude"
                        type="number"
                        step="any"
                        value={String(formState.latitude ?? '')}
                        onChange={(v) => setFormState({ ...formState, latitude: Number(v) })}
                        required
                      />
                      <FormField
                        label="Longitude"
                        type="number"
                        step="any"
                        value={String(formState.longitude ?? '')}
                        onChange={(v) => setFormState({ ...formState, longitude: Number(v) })}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-[#4A3025]">Foto Perumahan</label>
                      <select
                        value={String(formState.image_url || '')}
                        onChange={(e) => setFormState({ ...formState, image_url: e.target.value })}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30"
                      >
                        {IMAGE_PRESETS.map((p) => (
                          <option key={p.value} value={p.value}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <FormTextArea
                      label="Deskripsi Perumahan"
                      value={String(formState.description || '')}
                      onChange={(v) => setFormState({ ...formState, description: v })}
                    />
                    <label className="flex items-center gap-2 text-sm text-[#4A3025] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(formState.is_featured)}
                        onChange={(e) => setFormState({ ...formState, is_featured: e.target.checked })}
                      />
                      Tampilkan sebagai rekomendasi di Halaman Beranda
                    </label>
                  </>
                )}

                {activeTab === 'unit' && (
                  <>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-[#4A3025]">Perumahan</label>
                      <select
                        required
                        value={String(formState.estate_id || '')}
                        onChange={(e) => setFormState({ ...formState, estate_id: Number(e.target.value) })}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30"
                      >
                        {estates.map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <FormField
                      label="Nama Tipe Unit"
                      value={String(formState.type_name || '')}
                      onChange={(v) => setFormState({ ...formState, type_name: v })}
                      required
                    />
                    <FormField
                      label="Harga (Rp)"
                      type="number"
                      value={String(formState.price ?? '')}
                      onChange={(v) => setFormState({ ...formState, price: Number(v) })}
                      required
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <FormField
                        label="Luas Tanah (m²)"
                        type="number"
                        value={String(formState.land_area ?? '')}
                        onChange={(v) => setFormState({ ...formState, land_area: Number(v) })}
                        required
                      />
                      <FormField
                        label="Luas Bangunan (m²)"
                        type="number"
                        value={String(formState.building_area ?? '')}
                        onChange={(v) => setFormState({ ...formState, building_area: Number(v) })}
                        required
                      />
                      <FormField
                        label="Jumlah Kamar Tidur"
                        type="number"
                        value={String(formState.bedrooms ?? '')}
                        onChange={(v) => setFormState({ ...formState, bedrooms: Number(v) })}
                        required
                      />
                      <FormField
                        label="Jumlah Kamar Mandi"
                        type="number"
                        value={String(formState.bathrooms ?? '')}
                        onChange={(v) => setFormState({ ...formState, bathrooms: Number(v) })}
                        required
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-xs font-semibold text-[#4A3025]">Status Ketersediaan</label>
                        <select
                          value={String(formState.availability_status || 'Tersedia')}
                          onChange={(e) => setFormState({ ...formState, availability_status: e.target.value })}
                          className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30"
                        >
                          <option value="Tersedia">Tersedia</option>
                          <option value="Terbatas">Terbatas</option>
                          <option value="Terjual Habis">Terjual Habis</option>
                        </select>
                      </div>
                      <FormField
                        label="Jumlah Stok Unit"
                        type="number"
                        value={String(formState.stock ?? 1)}
                        onChange={(v) => setFormState({ ...formState, stock: Number(v) })}
                        required
                      />
                    </div>
                  </>
                )}

                {activeTab === 'fasilitas' && (
                  <>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-[#4A3025]">Perumahan</label>
                      <select
                        required
                        value={String(formState.estate_id || '')}
                        onChange={(e) => setFormState({ ...formState, estate_id: Number(e.target.value) })}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30"
                      >
                        {estates.map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <FormField
                      label="Nama Fasilitas"
                      value={String(formState.name || '')}
                      onChange={(v) => setFormState({ ...formState, name: v })}
                      required
                    />
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-[#4A3025]">Kategori Fasilitas</label>
                      <select
                        value={String(formState.category || 'Keamanan')}
                        onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30"
                      >
                        <option value="Keamanan">Keamanan</option>
                        <option value="Olahraga">Olahraga</option>
                        <option value="Ruang Terbuka">Ruang Terbuka</option>
                        <option value="Ibadah">Ibadah</option>
                        <option value="Infrastruktur">Infrastruktur</option>
                        <option value="Aksesibilitas">Aksesibilitas</option>
                        <option value="Pendidikan & Kesehatan">Pendidikan & Kesehatan</option>
                        <option value="Sosial">Sosial</option>
                      </select>
                    </div>
                    <FormTextArea
                      label="Keterangan Fasilitas"
                      value={String(formState.description || '')}
                      onChange={(v) => setFormState({ ...formState, description: v })}
                    />
                  </>
                )}

                {activeTab === 'pengguna' && (
                  <>
                    <FormField
                      label="Nama Lengkap"
                      value={String(formState.full_name || '')}
                      onChange={(v) => setFormState({ ...formState, full_name: v })}
                      required
                    />
                    <FormField
                      label="Alamat Email"
                      type="email"
                      value={String(formState.email || '')}
                      onChange={(v) => setFormState({ ...formState, email: v })}
                      required
                    />
                    <FormField
                      label="Nomor Telepon"
                      value={String(formState.phone || '')}
                      onChange={(v) => setFormState({ ...formState, phone: v })}
                      required
                    />
                    <FormField
                      label={modalMode === 'ubah' ? 'Kata Sandi Baru (Kosongkan jika tidak diubah)' : 'Kata Sandi'}
                      type="password"
                      value={String(formState.password || '')}
                      onChange={(v) => setFormState({ ...formState, password: v })}
                      required={modalMode === 'tambah'}
                    />
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-[#4A3025]">Peran Pengguna</label>
                      <select
                        value={String(formState.role || 'pengguna')}
                        onChange={(e) => setFormState({ ...formState, role: e.target.value })}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30"
                      >
                        <option value="pengguna">Pengguna</option>
                        <option value="admin">Admin</option>
                      </select>
                    </div>
                  </>
                )}

                {activeTab === 'pertanyaan' && (
                  <>
                    <div className="bg-[#F5EFE6] p-3.5 rounded-lg text-sm space-y-1">
                      <p className="font-semibold text-[#4A3025]">
                        Pertanyaan dari {String(formState.sender_name || '')}
                      </p>
                      <p className="text-[#4A3025]/80">{String(formState.message || '')}</p>
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-[#4A3025]">Status Tanggapan</label>
                      <select
                        value={String(formState.status || 'Menunggu')}
                        onChange={(e) => setFormState({ ...formState, status: e.target.value })}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30"
                      >
                        <option value="Menunggu">Menunggu</option>
                        <option value="Dibalas">Dibalas</option>
                      </select>
                    </div>
                    <FormTextArea
                      label="Balasan Pengembang / Admin"
                      value={String(formState.admin_reply || '')}
                      onChange={(v) => setFormState({ ...formState, admin_reply: v, status: v.trim() ? 'Dibalas' : String(formState.status) })}
                    />
                  </>
                )}

                <div className="pt-4 border-t border-[#E6D5C3]/70 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="px-4 py-2 text-sm font-medium border border-[#E6D5C3] text-[#4A3025] rounded-lg cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2 text-sm font-semibold bg-[#8B634B] text-white rounded-lg hover:bg-[#4A3025] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? 'Menyimpan...' : 'Simpan Data'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function DataTable({
  loading,
  headers,
  rows,
  emptyText,
}: {
  loading: boolean;
  headers: string[];
  rows: React.ReactNode[];
  emptyText: string;
}) {
  return (
    <div className="bg-white rounded-xl border border-[#E6D5C3] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#E6D5C3]/50 border-b border-[#E6D5C3] text-xs font-semibold text-[#4A3025]">
            <tr>
              {headers.map((h) => (
                <th key={h} className="px-4 py-3 whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E6D5C3]/60">
            {loading ? (
              <tr>
                <td colSpan={headers.length} className="px-4 py-8 text-center text-[#4A3025]/60">
                  Memuat data dari basis data...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={headers.length} className="px-4 py-8 text-center text-[#4A3025]/70">
                  {emptyText}
                </td>
              </tr>
            ) : (
              rows
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function RowActions({
  onView,
  onEdit,
  onDelete,
}: {
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={onView}
        title="Lihat Data"
        className="p-1.5 rounded-lg text-[#4A3025]/75 hover:bg-[#F5EFE6] hover:text-[#4A3025] cursor-pointer"
      >
        <Eye className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={onEdit}
        title="Ubah Data"
        className="p-1.5 rounded-lg text-[#8B634B] hover:bg-[#F5EFE6] hover:text-[#4A3025] cursor-pointer"
      >
        <Pencil className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={onDelete}
        title="Hapus Data"
        className="p-1.5 rounded-lg text-[#991B1B] hover:bg-red-50 cursor-pointer"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );
}

function FormField({
  label,
  value,
  onChange,
  type = 'text',
  step,
  required = false,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  type?: string;
  step?: string;
  required?: boolean;
}) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-semibold text-[#4A3025]">{label}</label>
      <input
        type={type}
        step={step}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 text-[#4A3025] focus:outline-none focus:border-[#8B634B]"
      />
    </div>
  );
}

function FormTextArea({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-semibold text-[#4A3025]">{label}</label>
      <textarea
        rows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 text-[#4A3025] focus:outline-none focus:border-[#8B634B]"
      />
    </div>
  );
}
