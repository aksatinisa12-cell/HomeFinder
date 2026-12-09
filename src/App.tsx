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
import { WelcomePage } from './pages/WelcomePage';
import { ProfilePage } from './pages/ProfilePage';
import { DeveloperDashboardPage } from './pages/DeveloperDashboardPage';
import { HousingEstate, User } from './types';

const VALID_PAGES: PageRoute[] = [
  'welcome',
  'beranda',
  'cari',
  'peta',
  'tentang',
  'masuk',
  'daftar',
  'detail',
  'favorit',
  'pertanyaan',
  'inquiry',
  'profil',
  'admin',
  'pengembang',
];

function parseRouteFromLocation(): { page: PageRoute; estateId: number | null } {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  const pathPage = window.location.pathname.replace(/^\/+|\/+$/g, '');
  if (!hash && pathPage && VALID_PAGES.includes(pathPage as PageRoute)) {
    return { page: pathPage as PageRoute, estateId: null };
  }
  if (!hash) return { page: 'welcome', estateId: null };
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
  const { user, loading: authLoading } = useAuth();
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
      if (page === 'welcome') {
        if (window.location.pathname !== '/' || window.location.hash) {
          window.history.pushState(null, '', `/${window.location.search}`);
        }
      } else {
        const targetHash = `#/${page}`;
        if (window.location.pathname !== '/') {
          window.history.pushState(null, '', `/${window.location.search}${targetHash}`);
        } else if (window.location.hash !== targetHash) {
          window.location.hash = targetHash;
        }
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (!authLoading && user && currentPage === 'welcome') {
      navigate('beranda');
    }
  }, [authLoading, currentPage, navigate, user]);

  useEffect(() => {
    if (!authLoading && !user && currentPage === 'profil') {
      navigate('welcome');
    }
  }, [authLoading, currentPage, navigate, user]);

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
    window.addEventListener('popstate', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('popstate', onHashChange);
    };
  }, []);

  const handleHomeSearch = (query: string) => {
    setSearchQuery(query);
    navigate('cari');
  };

  const handleContactDeveloper = (estateId: number) => {
    setInquiryEstateId(estateId);
    navigate(user ? 'inquiry' : 'masuk');
  };

  const handleAuthSuccess = (loggedUser: User) => {
    if (loggedUser.role === 'admin') {
      navigate('admin');
    } else if (inquiryEstateId !== null) {
      navigate('inquiry');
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
      {currentPage !== 'welcome' && <Navbar currentPage={currentPage} onNavigate={navigate} />}

      <div className="flex-1">
        {currentPage === 'welcome' && authLoading && (
          <div className="flex min-h-screen items-center justify-center bg-[#F5EFE6] text-sm text-[#4A3025]/70">
            Memeriksa sesi HomeFinder…
          </div>
        )}

        {currentPage === 'welcome' && !authLoading && !user && (
          <WelcomePage
            onAuthenticated={() => navigate('beranda')}
            onBrowseAsGuest={() => navigate('beranda')}
            onOpenDeveloperPortal={() => navigate('pengembang')}
          />
        )}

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
            onSwitchMode={navigate}
          />
        )}

        {currentPage === 'favorit' && (
          <FavoritesPage
            onViewDetail={handleViewDetail}
            onBrowseEstates={() => navigate('cari')}
            onRequireAuth={() => navigate('masuk')}
          />
        )}

        {(currentPage === 'pertanyaan' || currentPage === 'inquiry') && (
          <InquiryPage
            preselectedEstateId={inquiryEstateId}
            onRequireAuth={() => navigate('masuk')}
          />
        )}

        {currentPage === 'profil' && authLoading && (
          <div className="flex min-h-[55vh] items-center justify-center text-sm text-[#4A3025]/70">
            Memeriksa sesi HomeFinder…
          </div>
        )}

        {currentPage === 'profil' && !authLoading && user && (
          <ProfilePage onNavigate={navigate} />
        )}

        {currentPage === 'admin' && (
          <AdminDashboardPage
            onExitAdmin={() => navigate('beranda')}
            onLogoutDone={() => navigate('welcome')}
          />
        )}

        {currentPage === 'pengembang' && <DeveloperDashboardPage onNavigate={navigate} />}
      </div>

      {currentPage !== 'admin' && currentPage !== 'welcome' && <Footer onNavigate={navigate} />}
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
