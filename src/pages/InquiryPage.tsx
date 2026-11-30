import React, { useState, useEffect, useCallback } from 'react';
import { Send, CheckCircle2, Clock } from 'lucide-react';
import { HousingEstate, Inquiry } from '../types';
import { apiFetch } from '../utils/api';
import { formatTanggalIndonesia } from '../utils/format';
import { useAuth } from '../context/AuthContext';

interface InquiryPageProps {
  preselectedEstateId?: number | null;
}

export function InquiryPage({ preselectedEstateId }: InquiryPageProps) {
  const { user } = useAuth();
  const [estates, setEstates] = useState<HousingEstate[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);

  const [senderName, setSenderName] = useState(user?.full_name || '');
  const [senderEmail, setSenderEmail] = useState(user?.email || '');
  const [estateId, setEstateId] = useState<string>(preselectedEstateId ? String(preselectedEstateId) : '');
  const [message, setMessage] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (user) {
      setSenderName(user.full_name);
      setSenderEmail(user.email);
    }
  }, [user]);

  useEffect(() => {
    if (preselectedEstateId) {
      setEstateId(String(preselectedEstateId));
    }
  }, [preselectedEstateId]);

  const loadData = useCallback(async () => {
    try {
      const estatesData = await apiFetch<HousingEstate[]>('/api/estates');
      setEstates(estatesData);
      if (!preselectedEstateId && estatesData.length > 0 && !estateId) {
        setEstateId(String(estatesData[0].id));
      }
      if (user) {
        const inqData = await apiFetch<Inquiry[]>('/api/inquiries');
        setInquiries(inqData);
      }
    } catch {
      // Abaikan kesalahan sementara
    }
  }, [user, preselectedEstateId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!senderName.trim() || !estateId || !message.trim()) {
      setError('Nama pengguna, pilihan perumahan, dan isi pertanyaan wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string; inquiry: Inquiry }>('/api/inquiries', {
        method: 'POST',
        body: JSON.stringify({
          estate_id: Number(estateId),
          sender_name: senderName,
          sender_email: senderEmail || user?.email || 'pengunjung@homefinder.id',
          message,
        }),
      });
      setSuccess(res.message);
      setMessage('');
      if (res.inquiry) {
        setInquiries((prev) => [res.inquiry, ...prev]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim pertanyaan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="space-y-2 max-w-2xl">
        <p className="text-sm font-medium text-[#8B634B]">Layanan Konsultasi</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#4A3025]">
          Hubungi Pengembang
        </h1>
        <p className="text-sm sm:text-base text-[#4A3025]/75">
          Kirimkan pertanyaan terkait ketersediaan unit, rincian cicilan, spesifikasi bangunan, atau penjadwalan survei lokasi langsung ke pengembang.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Formulir Kirim Pertanyaan */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-[#E6D5C3] p-6 sm:p-8 space-y-5">
          <h2 className="font-display text-xl font-bold text-[#4A3025]">
            Formulir Pertanyaan
          </h2>

          {error && (
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              {error}
            </div>
          )}

          {success && (
            <div className="p-3.5 rounded-lg bg-[#2D6A4F]/10 border border-[#2D6A4F]/30 text-sm text-[#2D6A4F]">
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="tanya-nama" className="block text-xs font-semibold text-[#4A3025]">
                Nama Pengguna
              </label>
              <input
                id="tanya-nama"
                type="text"
                required
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Masukkan nama lengkap Anda"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 text-[#4A3025] focus:outline-none focus:border-[#8B634B]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="tanya-email" className="block text-xs font-semibold text-[#4A3025]">
                Alamat Email Kontak
              </label>
              <input
                id="tanya-email"
                type="email"
                required
                value={senderEmail}
                onChange={(e) => setSenderEmail(e.target.value)}
                placeholder="nama@contoh.id"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 text-[#4A3025] focus:outline-none focus:border-[#8B634B]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="tanya-perumahan" className="block text-xs font-semibold text-[#4A3025]">
                Pilih Perumahan
              </label>
              <select
                id="tanya-perumahan"
                required
                value={estateId}
                onChange={(e) => setEstateId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 text-[#4A3025] focus:outline-none focus:border-[#8B634B]"
              >
                <option value="">-- Pilih Perumahan Tujuan --</option>
                {estates.map((est) => (
                  <option key={est.id} value={est.id}>
                    {est.name} ({est.city})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="tanya-isi" className="block text-xs font-semibold text-[#4A3025]">
                Isi Pertanyaan
              </label>
              <textarea
                id="tanya-isi"
                required
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tuliskan pertanyaan Anda mengenai unit rumah, lokasi, atau jadwal kunjungan..."
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E6D5C3] bg-[#F5EFE6]/30 text-[#4A3025] focus:outline-none focus:border-[#8B634B]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold bg-[#8B634B] text-white rounded-lg hover:bg-[#4A3025] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Mengirim...' : 'Kirim Pertanyaan'}
            </button>
          </form>
        </div>

        {/* Riwayat Pertanyaan */}
        <div className="lg:col-span-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#4A3025]">
            Riwayat Pertanyaan Terkirim
          </h2>

          {inquiries.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E6D5C3] p-8 text-sm text-[#4A3025]/75">
              {user
                ? 'Anda belum memiliki riwayat pertanyaan. Gunakan formulir di sebelah kiri untuk mulai menghubungi pengembang.'
                : 'Pertanyaan yang Anda kirimkan akan tersimpan ke dalam basis data. Masuk ke akun Anda untuk memantau balasan pengembang.'}
            </div>
          ) : (
            <div className="space-y-4">
              {inquiries.map((inq) => (
                <div key={inq.id} className="bg-white rounded-xl border border-[#E6D5C3] p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-base font-semibold text-[#4A3025]">
                      {inq.estate_name || `Perumahan #${inq.estate_id}`}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        inq.status === 'Dibalas' ? 'text-[#2D6A4F]' : 'text-[#B45309]'
                      }`}
                    >
                      {inq.status === 'Dibalas' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      {inq.status}
                    </span>
                  </div>

                  <p className="text-sm text-[#4A3025]/85">{inq.message}</p>

                  {inq.admin_reply && (
                    <div className="bg-[#F5EFE6] rounded-lg p-3.5 border border-[#E6D5C3] space-y-1">
                      <p className="text-xs font-semibold text-[#8B634B]">Tanggapan Pengembang / Admin:</p>
                      <p className="text-sm text-[#4A3025]">{inq.admin_reply}</p>
                    </div>
                  )}

                  <p className="text-xs text-[#4A3025]/55 tabular-nums">
                    Dikirim oleh {inq.sender_name} · {formatTanggalIndonesia(inq.created_at)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
