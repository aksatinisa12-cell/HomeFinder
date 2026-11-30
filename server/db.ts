import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import path from 'path';

const dbPath = path.resolve(process.cwd(), 'homefinder.db');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS developers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      address TEXT NOT NULL,
      description TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS housing_estates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      developer_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      address TEXT NOT NULL,
      city TEXT NOT NULL,
      description TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      image_url TEXT NOT NULL,
      is_featured INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (developer_id) REFERENCES developers(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS house_units (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      estate_id INTEGER NOT NULL,
      type_name TEXT NOT NULL,
      price INTEGER NOT NULL,
      land_area INTEGER NOT NULL,
      building_area INTEGER NOT NULL,
      bedrooms INTEGER NOT NULL,
      bathrooms INTEGER NOT NULL,
      availability_status TEXT NOT NULL CHECK (availability_status IN ('Tersedia', 'Terbatas', 'Terjual Habis')),
      stock INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (estate_id) REFERENCES housing_estates(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS facilities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      estate_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT DEFAULT '',
      FOREIGN KEY (estate_id) REFERENCES housing_estates(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      phone TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'pengguna')) DEFAULT 'pengguna',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS favorites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      estate_id INTEGER NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(user_id, estate_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (estate_id) REFERENCES housing_estates(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      estate_id INTEGER NOT NULL,
      sender_name TEXT NOT NULL,
      sender_email TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Menunggu', 'Dibalas')) DEFAULT 'Menunggu',
      admin_reply TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (estate_id) REFERENCES housing_estates(id) ON DELETE CASCADE
    );
  `);

  const devCount = (db.prepare('SELECT COUNT(*) as total FROM developers').get() as { total: number }).total;
  if (devCount > 0) {
    return;
  }

  // Seed 4 pengembang terpercaya
  const insertDeveloper = db.prepare(`
    INSERT INTO developers (name, phone, email, address, description)
    VALUES (?, ?, ?, ?, ?)
  `);

  const dev1 = insertDeveloper.run(
    'PT Graha Nusantara Properti',
    '021-7894510',
    'kontak@grahanusantara.co.id',
    'Jl. Kemang Raya No. 48, Jakarta Selatan',
    'Pengembang hunian tropis modern berpengalaman lebih dari 18 tahun di kawasan Jabodetabek.'
  ).lastInsertRowid;

  const dev2 = insertDeveloper.run(
    'PT Parahyangan Karya Mandiri',
    '022-4231890',
    'layanan@parahyangankarya.id',
    'Jl. Ir. H. Djuanda No. 112, Bandung',
    'Spesialis kawasan hunian dataran tinggi yang mengutamakan kelestarian alam dan tata ruang hijau.'
  ).lastInsertRowid;

  const dev3 = insertDeveloper.run(
    'PT Mataram Griya Utama',
    '0274-512340',
    'info@mataramgriya.co.id',
    'Jl. Palagan Tentara Pelajar KM 8, Sleman, Yogyakarta',
    'Menghadirkan hunian bernuansa Jawa modern yang harmonis, tenang, dan bernilai investasi tinggi.'
  ).lastInsertRowid;

  const dev4 = insertDeveloper.run(
    'PT Surya Megah Sentosa',
    '031-5678910',
    'pemasaran@suryamegah.id',
    'Jl. HR Muhammad No. 88, Surabaya',
    'Pengembang kawasan terpadu berstandar internasional dengan fasilitas keluarga lengkap di Jawa Timur dan Jawa Tengah.'
  ).lastInsertRowid;

  // Seed 6 perumahan dengan koordinat geografis akurat di Indonesia
  const insertEstate = db.prepare(`
    INSERT INTO housing_estates (developer_id, name, address, city, description, latitude, longitude, image_url, is_featured)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const e1 = insertEstate.run(
    dev1,
    'Graha Kemang Asri',
    'Jl. Kemang Timur Dalam No. 19, Bangka, Mampang Prapatan',
    'Jakarta Selatan',
    'Hunian tropis kontemporer dua lantai di kawasan strategis Jakarta Selatan. Dirancang dengan pencahayaan alami maksimal, material batu travertine hangat, serta sistem keamanan terpadu 24 jam.',
    -6.2607,
    106.8142,
    '/src/assets/images/estate_asri_kemang_1796052076074.jpg',
    1
  ).lastInsertRowid;

  const e2 = insertEstate.run(
    dev2,
    'Dago Pakar Residence',
    'Jl. Bukit Pakar Timur Kav. 24, Cimenyan',
    'Bandung',
    'Klaster perumahan eksklusif di perbukitan Dago Utara dengan panorama pegunungan yang sejuk dan asri. Menggabungkan arsitektur kayu jati dan dinding plester hangat.',
    -6.8632,
    107.6327,
    '/src/assets/images/estate_dago_hillside_1796052075726.jpg',
    1
  ).lastInsertRowid;

  const e3 = insertEstate.run(
    dev3,
    'Taman Sari Jogja',
    'Jl. Kaliurang KM 9.5, Ngaglik, Sleman',
    'Yogyakarta',
    'Kawasan hunian Jawa modern yang tenang dengan taman halaman luas dan beranda kayu terbuka. Dekat dengan pusat pendidikan tinggi dan akses jalan lingkar utara.',
    -7.747,
    110.3712,
    '/src/assets/images/estate_jogja_serene_1796052076379.jpg',
    1
  ).lastInsertRowid;

  const e4 = insertEstate.run(
    dev1,
    'The Zora BSD Avenue',
    'Jl. BSD Boulevard Utara No. 7, Pagedangan',
    'Tangerang Selatan',
    'Rumah bandar minimalis modern dengan jalur pejalan kaki rindang dan tata letak ruang fleksibel untuk keluarga muda maupun eksekutif urban.',
    -6.2945,
    106.6438,
    '/src/assets/images/estate_bsd_avenue_1796052076568.jpg',
    1
  ).lastInsertRowid;

  const e5 = insertEstate.run(
    dev4,
    'CitraLand Pakuwon Asri',
    'Jl. Raya Lakarsantri No. 105, Sambikerep',
    'Surabaya',
    'Perumahan keluarga modern di Surabaya Barat dengan fasad batu alam krem, akses cepat ke jalan tol, serta kawasan komersial dan ruang terbuka hijau.',
    -7.2892,
    112.6584,
    '/src/assets/images/estate_citraland_bay_1796052077344.jpg',
    1
  ).lastInsertRowid;

  const e6 = insertEstate.run(
    dev4,
    'Candi Golf Vista',
    'Jl. Jangli Boulevard No. 32, Candisari',
    'Semarang',
    'Kawasan residensial berkonsep resor di perbukitan selatan Semarang dengan jalan lingkungan lebar, pepohonan palem, dan pemandangan kota yang menawan.',
    -7.0285,
    110.4281,
    '/src/assets/images/hero_modern_residence_1796052075630.jpg',
    1
  ).lastInsertRowid;

  // Seed unit rumah (house_units)
  const insertUnit = db.prepare(`
    INSERT INTO house_units (estate_id, type_name, price, land_area, building_area, bedrooms, bathrooms, availability_status, stock)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // e1 Graha Kemang Asri
  insertUnit.run(e1, 'Tipe 120/140 (Cendana)', 2850000000, 140, 120, 3, 3, 'Tersedia', 5);
  insertUnit.run(e1, 'Tipe 160/180 (Mahoni)', 3650000000, 180, 160, 4, 4, 'Terbatas', 2);

  // e2 Dago Pakar Residence
  insertUnit.run(e2, 'Tipe 90/120 (Pinus)', 1650000000, 120, 90, 3, 2, 'Tersedia', 7);
  insertUnit.run(e2, 'Tipe 145/200 (Cemara)', 2450000000, 200, 145, 4, 3, 'Terbatas', 3);

  // e3 Taman Sari Jogja
  insertUnit.run(e3, 'Tipe 45/90 (Srikandi)', 685000000, 90, 45, 2, 1, 'Tersedia', 12);
  insertUnit.run(e3, 'Tipe 70/120 (Arjuna)', 945000000, 120, 70, 3, 2, 'Tersedia', 6);
  insertUnit.run(e3, 'Tipe 110/160 (Pendopo)', 1380000000, 160, 110, 4, 3, 'Terjual Habis', 0);

  // e4 The Zora BSD Avenue
  insertUnit.run(e4, 'Tipe 75/84 (Kana)', 1420000000, 84, 75, 3, 2, 'Tersedia', 9);
  insertUnit.run(e4, 'Tipe 115/112 (Sora)', 2150000000, 112, 115, 4, 3, 'Terbatas', 3);

  // e5 CitraLand Pakuwon Asri
  insertUnit.run(e5, 'Tipe 65/105 (Lestari)', 1180000000, 105, 65, 3, 2, 'Tersedia', 8);
  insertUnit.run(e5, 'Tipe 130/160 (Harmoni)', 2290000000, 160, 130, 4, 3, 'Tersedia', 4);

  // e6 Candi Golf Vista
  insertUnit.run(e6, 'Tipe 85/120 (Bukit Asri)', 1250000000, 120, 85, 3, 2, 'Tersedia', 6);
  insertUnit.run(e6, 'Tipe 150/210 (Panorama)', 2580000000, 210, 150, 4, 4, 'Terbatas', 2);

  // Seed fasilitas (facilities)
  const insertFacility = db.prepare(`
    INSERT INTO facilities (estate_id, name, category, description)
    VALUES (?, ?, ?, ?)
  `);

  const facilityData: Array<[number | bigint, string, string, string]> = [
    [e1, 'Keamanan Gerbang Tunggal 24 Jam', 'Keamanan', 'Penjagaan petugas keamanan dan kamera pengawas CCTV di setiap sudut kawasan.'],
    [e1, 'Kolam Renang & Clubhouse Eksklusif', 'Olahraga', 'Fasilitas rekreasi privat khusus penghuni klaster.'],
    [e1, 'Taman Bermain Anak Teduh', 'Ruang Terbuka', 'Area bermain ramah anak dengan permukaan aman dan bangku taman.'],
    [e2, 'Jalur Lari Lintas Alam (Jogging Track)', 'Olahraga', 'Lintasan lari sepanjang 1,5 km mengelilingi area hijau berbukit.'],
    [e2, 'Masjid Al-Ikhlas Dago', 'Ibadah', 'Sarana ibadah yang nyaman dan luas di dalam kompleks perumahan.'],
    [e2, 'Sistem Kabel Bawah Tanah', 'Infrastruktur', 'Jaringan listrik dan internet serat optik tertata rapi di bawah tanah.'],
    [e3, 'Pendopo Komunitas Warga', 'Sosial', 'Balai pertemuan bernuansa kayu untuk kegiatan warga dan acara keluarga.'],
    [e3, 'Taman Hijau & Kolam Ikan', 'Ruang Terbuka', 'Taman tematik berudara segar di pusat lingkungan perumahan.'],
    [e3, 'Pos Keamanan Terpadu', 'Keamanan', 'Sistem akses kartu penghuni dan patroli rutin malam hari.'],
    [e4, 'Akses Jalan Tol & Stasiun Terdekat', 'Aksesibilitas', 'Berjarak 8 menit menuju gerbang tol dan stasiun kereta komuter.'],
    [e4, 'Pusat Kebugaran & Ruang Kerja Bersama', 'Olahraga', 'Area kebugaran dalam ruangan serta ruang kerja tenang bagi penghuni.'],
    [e4, 'Jalur Sepeda & Pejalan Kaki', 'Ruang Terbuka', 'Trotoar lebar bebas kendaraan bermotor di sepanjang klaster.'],
    [e5, 'Danau Buatan & Taman Refleksi', 'Ruang Terbuka', 'Area santai tepi air untuk keluarga di sore hari.'],
    [e5, 'Dekat Sekolah & Rumah Sakit', 'Pendidikan & Kesehatan', 'Berjarak kurang dari 10 menit menuju fasilitas pendidikan dan medis unggulan.'],
    [e6, 'Lapangan Tenis & Taman Tropis', 'Olahraga', 'Sarana olahraga luar ruangan yang terawat dengan pemandangan perbukitan.'],
    [e6, 'Masjid Agung Kawasan', 'Ibadah', 'Pusat kegiatan ibadah dengan kapasitas 300 jamaah dan area parkir luas.'],
  ];

  for (const [estId, name, category, desc] of facilityData) {
    insertFacility.run(estId, name, category, desc);
  }

  // Seed pengguna (1 Admin dan 1 Pengguna standar)
  const insertUser = db.prepare(`
    INSERT INTO users (full_name, email, password_hash, phone, role)
    VALUES (?, ?, ?, ?, ?)
  `);

  const adminHash = bcrypt.hashSync('admin123', 10);
  const userHash = bcrypt.hashSync('user123', 10);

  insertUser.run('Administrator HomeFinder', 'admin@homefinder.id', adminHash, '081100001111', 'admin');
  const demoUserId = insertUser.run('Budi Santoso', 'budi@homefinder.id', userHash, '081234567890', 'pengguna').lastInsertRowid;

  // Seed favorit contoh
  const insertFavorite = db.prepare(`
    INSERT INTO favorites (user_id, estate_id) VALUES (?, ?)
  `);
  insertFavorite.run(demoUserId, e1);
  insertFavorite.run(demoUserId, e3);

  // Seed pertanyaan contoh
  const insertInquiry = db.prepare(`
    INSERT INTO inquiries (user_id, estate_id, sender_name, sender_email, message, status, admin_reply)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertInquiry.run(
    demoUserId,
    e1,
    'Budi Santoso',
    'budi@homefinder.id',
    'Apakah tersedia skema pembayaran KPR syariah untuk Tipe 120/140 di Graha Kemang Asri?',
    'Dibalas',
    'Tersedia, Bapak Budi. Kami bekerja sama dengan beberapa bank syariah dengan tenor hingga 20 tahun dan uang muka mulai 10%.'
  );
  insertInquiry.run(
    demoUserId,
    e3,
    'Budi Santoso',
    'budi@homefinder.id',
    'Kapan jadwal kunjungan lokasi untuk melihat rumah contoh Tipe 70/120?',
    'Menunggu',
    null
  );
}

export default db;
