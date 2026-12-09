import { useState } from 'react';
import { Building2, Heart, House, LogOut, Menu, MessageSquareText, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export type PageRoute =
  | 'welcome'
  | 'beranda'
  | 'cari'
  | 'peta'
  | 'tentang'
  | 'masuk'
  | 'daftar'
  | 'detail'
  | 'favorit'
  | 'pertanyaan'
  | 'inquiry'
  | 'profil'
  | 'admin'
  | 'pengembang';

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
    onNavigate('welcome');
  };

  const linkClass = (page: PageRoute) =>
    `text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 py-1 border-b-2 ${
      currentPage === page
        ? 'text-[#4A3025] border-[#8B634B]'
        : 'text-[#4A3025]/75 border-transparent hover:text-[#8B634B] hover:border-[#B89578]'
    }`;

  const roleLabel = user?.role === 'admin' ? 'Administrator' : 'Pengguna';

  return (
    <header className="sticky top-0 z-40 bg-[#F5EFE6]/95 backdrop-blur-sm border-b border-[#E6D5C3]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zona 1: Wordmark Tunggal */}
        <button
          type="button"
          onClick={() => handleNav('beranda')}
          className="inline-flex items-center gap-2 font-display text-2xl font-bold tracking-tight text-[#4A3025] transition-colors hover:text-[#8B634B] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#8B634B] text-white">
            <House className="h-5 w-5" />
          </span>
          <span>HomeFinder</span>
        </button>

        {/* Zona 2: Tautan Navigasi Satu Baris */}
        <nav className="hidden xl:flex items-center gap-4">
          <button type="button" onClick={() => handleNav('beranda')} className={`${linkClass('beranda')} cursor-pointer`}>
            Beranda
          </button>
          <button type="button" onClick={() => handleNav('peta')} className={`${linkClass('peta')} cursor-pointer`}>
            Peta Perumahan
          </button>
          <button type="button" onClick={() => handleNav('cari')} className={`${linkClass('cari')} cursor-pointer`}>
            Jelajah Area
          </button>
          <button type="button" onClick={() => handleNav('tentang')} className={`${linkClass('tentang')} cursor-pointer`}>
            Tentang
          </button>
          <button type="button" onClick={() => handleNav('pengembang')} className={`${linkClass('pengembang')} cursor-pointer`}>
            Portal Pengembang
          </button>
        </nav>

        {/* Zona 3: Aksi Utama */}
        <div className="hidden xl:flex items-center gap-2 shrink-0">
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
                className="px-4 py-2.5 text-sm font-medium bg-[#8B634B] text-white rounded-lg hover:bg-[#4A3025] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Daftar Sekarang
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleNav('profil')}
                aria-label="Buka profil pengguna"
                className="inline-flex max-w-[150px] items-center gap-2 rounded-lg border border-[#E6D5C3] bg-white px-3 py-2 text-left transition hover:border-[#B89578] hover:bg-[#F5EFE6] cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#8B634B]" />
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold text-[#4A3025]">{user.full_name}</span>
                  <span className="block text-[10px] text-[#8B634B]">{roleLabel}</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleNav('favorit')}
                className="inline-flex items-center gap-1.5 px-2 py-2 text-xs font-medium text-[#4A3025] transition-colors hover:text-[#8B634B] whitespace-nowrap cursor-pointer"
              >
                <Heart className="h-4 w-4" />
                Favorit Saya
              </button>
              <button
                type="button"
                onClick={() => handleNav('inquiry')}
                className="inline-flex items-center gap-1.5 px-2 py-2 text-xs font-medium text-[#4A3025] transition-colors hover:text-[#8B634B] whitespace-nowrap cursor-pointer"
              >
                <MessageSquareText className="h-4 w-4" />
                Riwayat Inquiry
              </button>
              {user.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => handleNav('admin')}
                  className="px-2 py-2 text-xs font-medium text-[#8B634B] hover:text-[#4A3025] whitespace-nowrap cursor-pointer"
                >
                  Admin
                </button>
              )}
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Keluar"
                className="inline-flex items-center gap-1 px-2 py-2 text-xs font-medium text-[#4A3025]/80 transition-colors hover:text-[#4A3025] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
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
          className="xl:hidden p-2.5 text-[#4A3025] hover:bg-[#E6D5C3]/60 rounded-lg transition-colors cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Laci Navigasi Seluler */}
      {mobileOpen && (
        <div className="xl:hidden bg-[#F5EFE6] border-t border-[#E6D5C3] px-4 py-4 space-y-2">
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
            Jelajah Area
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
            Tentang
          </button>
          <button
            type="button"
            onClick={() => handleNav('pengembang')}
            className={`flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium hover:bg-[#E6D5C3]/50 ${currentPage === 'pengembang' ? 'text-[#8B634B]' : 'text-[#4A3025]'}`}
          >
            <Building2 className="h-4 w-4" /> Portal Pengembang
          </button>

          {user && (
            <>
              <button
                type="button"
                onClick={() => handleNav('favorit')}
                className="block w-full text-left px-3 py-2.5 text-sm font-medium text-[#4A3025] hover:bg-[#E6D5C3]/50 rounded-lg"
              >
                Favorit Saya
              </button>
              <button
                type="button"
                onClick={() => handleNav('inquiry')}
                className="block w-full text-left px-3 py-2.5 text-sm font-medium text-[#4A3025] hover:bg-[#E6D5C3]/50 rounded-lg"
              >
                Riwayat Inquiry
              </button>
              <button
                type="button"
                onClick={() => handleNav('profil')}
                className="block w-full text-left px-3 py-2.5 text-sm font-medium text-[#4A3025] hover:bg-[#E6D5C3]/50 rounded-lg"
              >
                Profil Saya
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
                  Daftar Sekarang
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleNav('profil')}
                  className="w-full rounded-lg border border-[#E6D5C3] bg-white px-3 py-2.5 text-left transition hover:border-[#B89578]"
                >
                  <p className="truncate text-sm font-semibold text-[#4A3025]">{user.full_name}</p>
                  <p className="text-xs text-[#8B634B]">{roleLabel}</p>
                  <span className="mt-1 inline-block text-xs font-semibold text-[#8B634B]">Profil Saya</span>
                </button>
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
                  Keluar
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
