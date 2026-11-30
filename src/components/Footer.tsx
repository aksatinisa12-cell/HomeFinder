import { PageRoute } from './Navbar';

interface FooterProps {
  onNavigate: (page: PageRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="bg-[#4A3025] text-[#F5EFE6] border-t border-[#8B634B]/30">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <p className="font-display text-2xl font-bold text-white">HomeFinder</p>
            <p className="text-sm text-[#E6D5C3] max-w-md leading-relaxed">
              Sistem informasi geospasial perumahan berbasis website yang membantu masyarakat menelusuri lokasi, tipe unit, fasilitas kawasan, dan pengembang tepercaya secara akurat.
            </p>
          </div>

          <div className="space-y-3">
            <p className="text-sm font-semibold text-white">Navigasi Utama</p>
            <ul className="space-y-2 text-sm text-[#E6D5C3]">
              <li>
                <button type="button" onClick={() => onNavigate('beranda')} className="hover:text-white transition-colors cursor-pointer">
                  Beranda
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('cari')} className="hover:text-white transition-colors cursor-pointer">
                  Cari Perumahan
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('peta')} className="hover:text-white transition-colors cursor-pointer">
                  Peta Perumahan
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('tentang')} className="hover:text-white transition-colors cursor-pointer">
                  Tentang Kami
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <p className="text-sm font-semibold text-white">Informasi Kontak</p>
            <ul className="space-y-2 text-sm text-[#E6D5C3]">
              <li>Jl. Kemang Raya No. 48, Jakarta Selatan</li>
              <li className="tabular-nums">Telepon: (021) 7894-5100</li>
              <li>Email: layanan@homefinder.id</li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('pertanyaan')}
                  className="text-[#B89578] hover:text-white underline underline-offset-4 transition-colors cursor-pointer"
                >
                  Kirim Pertanyaan Sekarang
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#8B634B]/40 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#E6D5C3]/80">
          <p>© 2026 HomeFinder — Sistem Informasi Geospasial Perumahan.</p>
          <p>Seluruh data terintegrasi dengan peta digital OpenStreetMap & Leaflet.js.</p>
        </div>
      </div>
    </footer>
  );
}
