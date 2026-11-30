import { useState } from 'react';
import { AuthProvider } from './context/AuthContext';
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
import { User } from './types';

function HomeFinderApp() {
  const [currentPage, setCurrentPage] = useState<PageRoute>('beranda');
  const [selectedEstateId, setSelectedEstateId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [inquiryEstateId, setInquiryEstateId] = useState<number | null>(null);

  const navigate = (page: PageRoute) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleViewDetail = (id: number) => {
    setSelectedEstateId(id);
    navigate('detail');
  };

  const handleHomeSearch = (query: string) => {
    setSearchQuery(query);
    navigate('cari');
  };

  const handleContactDeveloper = (estateId: number) => {
    setInquiryEstateId(estateId);
    navigate('pertanyaan');
  };

  const handleAuthSuccess = (loggedUser: User) => {
    if (loggedUser.role === 'admin') {
      navigate('admin');
    } else {
      navigate('beranda');
    }
  };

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
            onBack={() => navigate('cari')}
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
          <InquiryPage preselectedEstateId={inquiryEstateId} />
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
