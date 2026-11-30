import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export type PageRoute =
  | 'beranda'
  | 'cari'
  | 'peta'
  | 'tentang'
  | 'masuk'
  | 'daftar'
  | 'detail'
  | 'favorit'
  | 'pertanyaan'
  | 'admin';

interface NavbarProps {
  currentPage: PageRoute;
  onNavigate: (page: PageRoute) => void;
}

export function Navbar({ currentPage, onNavigate }: NavbarProps) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (page: PageRoute) => {
    setMobileOpen(false);
    onNavigate(page);
  };

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    onNavigate('beranda');
  };

  const linkClass = (page: PageRoute) =>
    `text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 py-1 border-b-2 ${
      currentPage === page
        ? 'text-[#4A3025] border-[#8B634B]'
        : 'text-[#4A3025]/75 border-transparent hover:text-[#8B634B] hover:border-[#B89578]'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-[#F5EFE6]/95 backdrop-blur-sm border-b border-[#E6D5C3]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zona 1: Wordmark Tunggal */}
        <button
          type="button"
          onClick={() => handleNav('beranda')}
          className="font-display text-2xl font-bold tracking-tight text-[#4A3025] hover:text-[#8B634B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          HomeFinder
        </button>

        {/* Zona 2: Tautan Navigasi Satu Baris */}
        <nav className="hidden lg:flex items-center gap-6">
          <button type="button" onClick={() => handleNav('beranda')} className={`${linkClass('beranda')} cursor-pointer`}>
            Beranda
          </button>
          <button type="button" onClick={() => handleNav('cari')} className={`${linkClass('cari')} cursor-pointer`}>
            Cari Perumahan
          </button>
          <button type="button" onClick={() => handleNav('peta')} className={`${linkClass('peta')} cursor-pointer`}>
            Peta Perumahan
          </button>
          <button type="button" onClick={() => handleNav('tentang')} className={`${linkClass('tentang')} cursor-pointer`}>
            Tentang Kami
          </button>
          {user && user.role === 'pengguna' && (
            <button type="button" onClick={() => handleNav('favorit')} className={`${linkClass('favorit')} cursor-pointer`}>
              Favorit Saya
            </button>
          )}
          {user && user.role === 'pengguna' && (
            <button type="button" onClick={() => handleNav('pertanyaan')} className={`${linkClass('pertanyaan')} cursor-pointer`}>
              Hubungi Pengembang
            </button>
          )}
        </nav>

        {/* Zona 3: Aksi Utama */}
        <div className="hidden lg:flex items-center gap-4 shrink-0">
          {!user ? (
            <>
              <button
                type="button"
                onClick={() => handleNav('masuk')}
                className="text-sm font-medium text-[#4A3025] hover:text-[#8B634B] transition-colors whitespace-nowrap shrink-0 px-3 py-2 cursor-pointer"
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => handleNav('daftar')}
                className="px-5 py-2.5 text-sm font-medium bg-[#8B634B] text-white rounded-lg hover:bg-[#4A3025] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Daftar
              </button>
            </>
          ) : user.role === 'admin' ? (
            <>
              <button
                type="button"
                onClick={() => handleNav('admin')}
                className="px-4 py-2 text-sm font-medium bg-[#8B634B] text-white rounded-lg hover:bg-[#4A3025] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Dashboard Admin
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="text-sm font-medium text-[#4A3025]/80 hover:text-[#4A3025] transition-colors whitespace-nowrap shrink-0 px-2 py-2 cursor-pointer"
              >
                Keluar
              </button>
            </>
          ) : (
            <>
              <span className="text-sm text-[#4A3025]/80 truncate max-w-[140px]">
                {user.full_name}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="px-4 py-2 text-sm font-medium border border-[#8B634B] text-[#8B634B] rounded-lg hover:bg-[#8B634B] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Keluar
              </button>
            </>
          )}
        </div>

        {/* Tombol Menu Seluler */}
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
          className="lg:hidden p-2.5 text-[#4A3025] hover:bg-[#E6D5C3]/60 rounded-lg transition-colors cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Laci Navigasi Seluler */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#F5EFE6] border-t border-[#E6D5C3] px-4 py-4 space-y-2">
          <button
            type="button"
            onClick={() => handleNav('beranda')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-[#4A3025] hover:bg-[#E6D5C3]/50 rounded-lg"
          >
            Beranda
          </button>
          <button
            type="button"
            onClick={() => handleNav('cari')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-[#4A3025] hover:bg-[#E6D5C3]/50 rounded-lg"
          >
            Cari Perumahan
          </button>
          <button
            type="button"
            onClick={() => handleNav('peta')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-[#4A3025] hover:bg-[#E6D5C3]/50 rounded-lg"
          >
            Peta Perumahan
          </button>
          <button
            type="button"
            onClick={() => handleNav('tentang')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-[#4A3025] hover:bg-[#E6D5C3]/50 rounded-lg"
          >
            Tentang Kami
          </button>

          {user && user.role === 'pengguna' && (
            <>
              <button
                type="button"
                onClick={() => handleNav('favorit')}
                className="block w-full text-left px-3 py-2.5 text-sm font-medium text-[#4A3025] hover:bg-[#E6D5C3]/50 rounded-lg"
              >
                Perumahan Favorit Saya
              </button>
              <button
                type="button"
                onClick={() => handleNav('pertanyaan')}
                className="block w-full text-left px-3 py-2.5 text-sm font-medium text-[#4A3025] hover:bg-[#E6D5C3]/50 rounded-lg"
              >
                Hubungi Pengembang
              </button>
            </>
          )}

          <div className="pt-3 border-t border-[#E6D5C3] flex flex-col gap-2">
            {!user ? (
              <>
                <button
                  type="button"
                  onClick={() => handleNav('masuk')}
                  className="w-full py-2.5 text-sm font-medium border border-[#8B634B] text-[#8B634B] rounded-lg"
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('daftar')}
                  className="w-full py-2.5 text-sm font-medium bg-[#8B634B] text-white rounded-lg"
                >
                  Daftar
                </button>
              </>
            ) : (
              <>
                {user.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => handleNav('admin')}
                    className="w-full py-2.5 text-sm font-medium bg-[#8B634B] text-white rounded-lg"
                  >
                    Dashboard Admin
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full py-2.5 text-sm font-medium border border-[#8B634B] text-[#4A3025] rounded-lg"
                >
                  Keluar ({user.full_name})
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
