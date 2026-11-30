import { MapPin, ShieldCheck, Layers, Users } from 'lucide-react';
import { PageRoute } from '../components/Navbar';

interface AboutPageProps {
  onNavigate: (page: PageRoute) => void;
}

export function AboutPage({ onNavigate }: AboutPageProps) {
  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-4">
          <p className="text-sm font-medium text-[#8B634B]">Tentang HomeFinder</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#4A3025] leading-tight text-balance">
            Menghadirkan Transparansi Data Geospasial untuk Pencarian Hunian di Indonesia
          </h1>
          <p className="text-base text-[#4A3025]/80 leading-relaxed">
            HomeFinder adalah sistem informasi geospasial perumahan berbasis website yang dirancang untuk menyatukan data pengembang, lokasi geografis akurat, spesifikasi tipe unit rumah, serta kelengkapan fasilitas kawasan ke dalam satu antarmuka yang bersih dan mudah dipahami.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('peta')}
              className="px-5 py-2.5 text-sm font-semibold bg-[#8B634B] text-white rounded-lg hover:bg-[#4A3025] transition-colors cursor-pointer"
            >
              Jelajahi Peta Perumahan
            </button>
            <button
              type="button"
              onClick={() => onNavigate('cari')}
              className="px-5 py-2.5 text-sm font-medium border border-[#8B634B] text-[#8B634B] rounded-lg hover:bg-[#E6D5C3]/40 transition-colors cursor-pointer"
            >
              Lihat Katalog Perumahan
            </button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-2xl overflow-hidden border border-[#E6D5C3] aspect-[4/3] bg-[#E6D5C3]">
            <img
              src="/src/assets/images/estate_jogja_serene_1796052076379.jpg"
              alt="Lingkungan perumahan asri yang terdata di HomeFinder"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* Pilar Utama Sistem */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white rounded-xl border border-[#E6D5C3] p-6 space-y-2.5">
          <MapPin className="w-6 h-6 text-[#8B634B]" />
          <h2 className="font-display text-lg font-semibold text-[#4A3025]">Pemetaan Interaktif</h2>
          <p className="text-sm text-[#4A3025]/75 leading-relaxed">
            Menggunakan Leaflet.js dan peta dasar OpenStreetMap untuk memvisualisasikan koordinat perumahan secara presisi.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E6D5C3] p-6 space-y-2.5">
          <Layers className="w-6 h-6 text-[#8B634B]" />
          <h2 className="font-display text-lg font-semibold text-[#4A3025]">Basis Data Terstruktur</h2>
          <p className="text-sm text-[#4A3025]/75 leading-relaxed">
            Mengelola tujuh entitas terhubung mulai dari pengembang, kawasan perumahan, tipe unit, fasilitas, hingga pertanyaan pengguna.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E6D5C3] p-6 space-y-2.5">
          <ShieldCheck className="w-6 h-6 text-[#8B634B]" />
          <h2 className="font-display text-lg font-semibold text-[#4A3025]">Informasi Terkurasi</h2>
          <p className="text-sm text-[#4A3025]/75 leading-relaxed">
            Setiap unit rumah menampilkan luas tanah, luas bangunan, jumlah kamar, harga, dan status ketersediaan yang jelas.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E6D5C3] p-6 space-y-2.5">
          <Users className="w-6 h-6 text-[#8B634B]" />
          <h2 className="font-display text-lg font-semibold text-[#4A3025]">Komunikasi Langsung</h2>
          <p className="text-sm text-[#4A3025]/75 leading-relaxed">
            Calon pembeli dapat menyimpan daftar favorit dan berkirim pertanyaan langsung dengan pengembang melalui sistem.
          </p>
        </div>
      </div>

      {/* Ringkasan Arsitektur Teknologi */}
      <div className="bg-[#E6D5C3]/55 rounded-2xl border border-[#E6D5C3] p-8 space-y-4">
        <h2 className="font-display text-2xl font-bold text-[#4A3025]">
          Arsitektur Sistem Informasi Geospasial
        </h2>
        <p className="text-sm sm:text-base text-[#4A3025]/80 leading-relaxed max-w-3xl">
          HomeFinder dibangun dengan antarmuka responsif menggunakan HTML, CSS, JavaScript, serta dukungan pemetaan digital Leaflet.js dan OpenStreetMap. Struktur basis data relasional dirancang selaras dengan standar implementasi PHP dan MySQL (`db_homefinder`) yang terdiri dari tabel pengembang (`developers`), perumahan (`housing_estates`), unit rumah (`house_units`), fasilitas (`facilities`), pengguna (`users`), favorit (`favorites`), dan pertanyaan (`inquiries`).
        </p>
      </div>
    </div>
  );
}
