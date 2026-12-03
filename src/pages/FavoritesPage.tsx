import { useState, useEffect, useCallback } from 'react';
import { Trash2, ArrowRight, MapPin, Home, Heart } from 'lucide-react';
import { FavoriteItem } from '../types';
import { apiFetch } from '../utils/api';
import { formatRupiah } from '../utils/format';
import { useAuth } from '../context/AuthContext';

interface FavoritesPageProps {
  onViewDetail: (id: number) => void;
  onBrowseEstates: () => void;
  onRequireAuth: () => void;
}

export function FavoritesPage({ onViewDetail, onBrowseEstates, onRequireAuth }: FavoritesPageProps) {
  const { user } = useAuth();
  const [items, setItems] = useState<FavoriteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  const loadFavorites = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch<FavoriteItem[]>('/api/favorites');
      setItems(data);
    } catch (err) {
      setItems([]);
      setMessage(err instanceof Error ? err.message : 'Gagal memuat daftar favorit.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadFavorites();
  }, [loadFavorites]);

  const handleRemove = async (estateId: number) => {
    setMessage('');
    try {
      await apiFetch(`/api/favorites/${estateId}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((item) => item.estate_id !== estateId));
      setMessage('Perumahan telah dihapus dari daftar favorit Anda.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Gagal menghapus perumahan dari favorit.');
    }
  };

  if (!user) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 text-center">
        <div className="max-w-md mx-auto bg-white rounded-2xl border border-[#E6D5C3] p-8 space-y-4">
          <Heart className="w-10 h-10 text-[#8B634B] mx-auto" />
          <h1 className="font-display text-2xl font-bold text-[#4A3025]">Perumahan Favorit Saya</h1>
          <p className="text-sm text-[#4A3025]/75">
            Silakan masuk ke akun Anda terlebih dahulu untuk melihat dan mengelola daftar perumahan yang telah Anda simpan.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-6 py-2.5 text-sm font-semibold bg-[#8B634B] text-white rounded-lg hover:bg-[#4A3025] transition-colors cursor-pointer"
          >
            Masuk Sekarang
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-2">
        <p className="text-sm font-medium text-[#8B634B]">Koleksi Tersimpan</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#4A3025]">
          Perumahan Favorit Saya
        </h1>
        <p className="text-sm text-[#4A3025]/75">
          Daftar perumahan pilihan yang telah Anda tandai untuk dibandingkan lebih lanjut.
        </p>
      </div>

      {message && (
        <div className="bg-white border border-[#8B634B] text-[#4A3025] px-4 py-3 rounded-xl text-sm">
          {message}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-white rounded-xl border border-[#E6D5C3] h-[360px] animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E6D5C3] p-12 text-center space-y-4">
          <p className="font-display text-xl font-semibold text-[#4A3025]">
            Belum Ada Perumahan Favorit
          </p>
          <p className="text-sm text-[#4A3025]/75 max-w-md mx-auto">
            Anda belum menyimpan perumahan apa pun. Jelajahi katalog kami dan tekan tombol Tambahkan ke Favorit pada halaman detail perumahan.
          </p>
          <button
            type="button"
            onClick={onBrowseEstates}
            className="px-6 py-2.5 text-sm font-semibold bg-[#8B634B] text-white rounded-lg hover:bg-[#4A3025] transition-colors cursor-pointer"
          >
            Cari Perumahan
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map(({ estate }) => (
            <article
              key={estate.id}
              className="bg-white rounded-xl border border-[#E6D5C3] overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] bg-[#E6D5C3] overflow-hidden">
                {estate.image_url ? (
                  <img
                    src={estate.image_url}
                    alt={estate.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[#8B634B]">
                    <Home className="w-10 h-10" />
                  </div>
                )}
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#8B634B]">
                    {estate.city} · {estate.developer_name}
                  </p>
                  <h2 className="font-display text-xl font-semibold text-[#4A3025]">
                    {estate.name}
                  </h2>
                  <p className="text-sm text-[#4A3025]/75 flex items-start gap-1.5 line-clamp-2">
                    <MapPin className="w-4 h-4 text-[#8B634B] shrink-0 mt-0.5" />
                    <span>{estate.address}</span>
                  </p>
                  <p className="text-base font-bold text-[#8B634B] pt-1 tabular-nums">
                    Mulai {formatRupiah(estate.min_price)}
                  </p>
                </div>

                <div className="pt-4 border-t border-[#E6D5C3]/70 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onViewDetail(estate.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#8B634B] text-white rounded-lg hover:bg-[#4A3025] transition-colors cursor-pointer"
                  >
                    Lihat Detail
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(estate.id)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-sm font-medium border border-[#E6D5C3] text-[#991B1B] rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    Hapus dari Favorit
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
