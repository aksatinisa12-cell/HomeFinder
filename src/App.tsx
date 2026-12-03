import { useState, useEffect, useCallback } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar, PageRoute } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { SearchPage } from './pages/SearchPage';
import { MapPage } from './pages/MapPage';
import { EstateDetailPage } from './pages/EstateDetailPage';
import { AuthPage } from './pages/AuthPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { InquiryPage } from './pages/InquiryPage';
import { AboutPage } from './pages/AboutPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { HousingEstate, User } from './types';

const VALID_PAGES: PageRoute[] = [
  'beranda',
  'cari',
  'peta',
  'tentang',
  'masuk',
  'daftar',
  'detail',
  'favorit',
  'pertanyaan',
  'admin',
];

function parseRouteFromLocation(): { page: PageRoute; estateId: number | null } {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  const detailMatch = hash.match(/^detail\/(\d+)$/);
  if (detailMatch) {
    const id = Number(detailMatch[1]);
    if (Number.isSafeInteger(id) && id > 0) {
      return { page: 'detail', estateId: id };
    }
  }
  if (VALID_PAGES.includes(hash as PageRoute) && hash !== 'detail') {
    return { page: hash as PageRoute, estateId: null };
  }
  return { page: 'beranda', estateId: null };
}

function HomeFinderApp() {
  const { user } = useAuth();
  const initialRoute = parseRouteFromLocation();
  const [currentPage, setCurrentPage] = useState<PageRoute>(initialRoute.page);
  const [previousPage, setPreviousPage] = useState<PageRoute>('cari');
  const [selectedEstateId, setSelectedEstateId] = useState<number | null>(initialRoute.estateId);
  const [selectedEstatePreview, setSelectedEstatePreview] = useState<HousingEstate | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [inquiryEstateId, setInquiryEstateId] = useState<number | null>(null);

  const navigate = useCallback((page: PageRoute) => {
    setCurrentPage(page);
    if (page !== 'detail') {
      const targetHash = page === 'beranda' ? '' : `#/${page}`;
      if (window.location.hash !== targetHash) {
        if (targetHash) {
          window.location.hash = targetHash;
        } else if (window.location.hash) {
          window.history.pushState(null, '', window.location.pathname + window.location.search);
        }
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleViewDetail = useCallback((id: number, estate?: HousingEstate) => {
    const resolvedId = Number(id ?? (estate as unknown as { id_perumahan?: unknown } | undefined)?.id_perumahan);
    if (!Number.isSafeInteger(resolvedId) || resolvedId < 1) return;

    setPreviousPage((prev) => (currentPage !== 'detail' ? currentPage : prev));
    setSelectedEstateId(resolvedId);
    setSelectedEstatePreview(estate ? { ...estate, id: resolvedId } : null);
    setCurrentPage('detail');
    const detailHash = `#/detail/${resolvedId}`;
    if (window.location.hash !== detailHash) {
      window.location.hash = detailHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentPage]);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseRouteFromLocation();
      if (parsed.page === 'detail' && parsed.estateId !== null) {
        setSelectedEstateId(parsed.estateId);
        setCurrentPage('detail');
      } else {
        setCurrentPage(parsed.page);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleHomeSearch = (query: string) => {
    setSearchQuery(query);
    navigate('cari');
  };

  const handleContactDeveloper = (estateId: number) => {
    setInquiryEstateId(estateId);
    navigate(user ? 'pertanyaan' : 'masuk');
  };

  const handleAuthSuccess = (loggedUser: User) => {
    if (loggedUser.role === 'admin') {
      navigate('admin');
    } else if (inquiryEstateId !== null) {
      navigate('pertanyaan');
    } else {
      navigate('beranda');
    }
  };

  const backLabel =
    previousPage === 'peta'
      ? 'Kembali ke Peta Perumahan'
      : previousPage === 'favorit'
        ? 'Kembali ke Favorit Saya'
        : previousPage === 'beranda'
          ? 'Kembali ke Beranda'
          : 'Kembali ke Daftar Perumahan';

  return (
    <div className="min-h-screen flex flex-col bg-[#F5EFE6] text-[#4A3025]">
      <Navbar currentPage={currentPage} onNavigate={navigate} />

      <div className="flex-1">
        {currentPage === 'beranda' && (
          <HomePage
            onNavigate={navigate}
            onSearchSubmit={handleHomeSearch}
            onViewDetail={handleViewDetail}
          />
        )}

        {currentPage === 'cari' && (
          <SearchPage initialQuery={searchQuery} onViewDetail={handleViewDetail} />
        )}

        {currentPage === 'peta' && <MapPage onViewDetail={handleViewDetail} />}

        {currentPage === 'tentang' && <AboutPage onNavigate={navigate} />}

        {currentPage === 'detail' && selectedEstateId !== null && (
          <EstateDetailPage
            estateId={selectedEstateId}
            initialEstate={selectedEstatePreview}
            backLabel={backLabel}
            onBack={() => navigate(previousPage)}
            onViewDetail={handleViewDetail}
            onContactDeveloper={handleContactDeveloper}
            onRequireAuth={() => navigate('masuk')}
          />
        )}

        {(currentPage === 'masuk' || currentPage === 'daftar') && (
          <AuthPage
            initialMode={currentPage}
            onSuccess={handleAuthSuccess}
            onSwitchMode={(mode) => setCurrentPage(mode)}
          />
        )}

        {currentPage === 'favorit' && (
          <FavoritesPage
            onViewDetail={handleViewDetail}
            onBrowseEstates={() => navigate('cari')}
            onRequireAuth={() => navigate('masuk')}
          />
        )}

        {currentPage === 'pertanyaan' && (
          <InquiryPage
            preselectedEstateId={inquiryEstateId}
            onRequireAuth={() => navigate('masuk')}
          />
        )}

        {currentPage === 'admin' && (
          <AdminDashboardPage
            onExitAdmin={() => navigate('beranda')}
            onLogoutDone={() => navigate('beranda')}
          />
        )}
      </div>

      {currentPage !== 'admin' && <Footer onNavigate={navigate} />}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <HomeFinderApp />
    </AuthProvider>
  );
}
