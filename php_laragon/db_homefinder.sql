-- Basis Data HomeFinder: db_homefinder
-- Kompatibel dengan MySQL / MariaDB di Laragon & phpMyAdmin

CREATE DATABASE IF NOT EXISTS db_homefinder CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE db_homefinder;

CREATE TABLE IF NOT EXISTS developers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  email VARCHAR(120) NOT NULL,
  address TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS housing_estates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  developer_id INT NOT NULL,
  name VARCHAR(160) NOT NULL,
  address TEXT NOT NULL,
  city VARCHAR(100) NOT NULL,
  description TEXT NOT NULL,
  latitude DECIMAL(10, 7) NOT NULL,
  longitude DECIMAL(10, 7) NOT NULL,
  image_url VARCHAR(255) NOT NULL,
  is_featured TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_estate_developer FOREIGN KEY (developer_id) REFERENCES developers(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS house_units (
  id INT AUTO_INCREMENT PRIMARY KEY,
  estate_id INT NOT NULL,
  type_name VARCHAR(120) NOT NULL,
  price BIGINT NOT NULL,
  land_area INT NOT NULL,
  building_area INT NOT NULL,
  bedrooms INT NOT NULL,
  bathrooms INT NOT NULL,
  availability_status ENUM('Tersedia', 'Terbatas', 'Terjual Habis') NOT NULL DEFAULT 'Tersedia',
  stock INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_unit_estate FOREIGN KEY (estate_id) REFERENCES housing_estates(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS facilities (
  id INT AUTO_INCREMENT PRIMARY KEY,
  estate_id INT NOT NULL,
  name VARCHAR(150) NOT NULL,
  category VARCHAR(80) NOT NULL,
  description TEXT,
  CONSTRAINT fk_facility_estate FOREIGN KEY (estate_id) REFERENCES housing_estates(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  role ENUM('admin', 'pengguna') NOT NULL DEFAULT 'pengguna',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS favorites (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  estate_id INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_estate (user_id, estate_id),
  CONSTRAINT fk_fav_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_fav_estate FOREIGN KEY (estate_id) REFERENCES housing_estates(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS inquiries (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  estate_id INT NOT NULL,
  sender_name VARCHAR(150) NOT NULL,
  sender_email VARCHAR(150) NOT NULL,
  message TEXT NOT NULL,
  status ENUM('Menunggu', 'Dibalas') NOT NULL DEFAULT 'Menunggu',
  admin_reply TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_inq_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_inq_estate FOREIGN KEY (estate_id) REFERENCES housing_estates(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Data Awal Pengembang
INSERT INTO developers (id, name, phone, email, address, description) VALUES
(1, 'PT Graha Nusantara Properti', '021-7894510', 'kontak@grahanusantara.co.id', 'Jl. Kemang Raya No. 48, Jakarta Selatan', 'Pengembang hunian tropis modern berpengalaman lebih dari 18 tahun di kawasan Jabodetabek.'),
(2, 'PT Parahyangan Karya Mandiri', '022-4231890', 'layanan@parahyangankarya.id', 'Jl. Ir. H. Djuanda No. 112, Bandung', 'Spesialis kawasan hunian dataran tinggi yang mengutamakan kelestarian alam dan tata ruang hijau.'),
(3, 'PT Mataram Griya Utama', '0274-512340', 'info@mataramgriya.co.id', 'Jl. Palagan Tentara Pelajar KM 8, Sleman, Yogyakarta', 'Menghadirkan hunian bernuansa Jawa modern yang harmonis, tenang, dan bernilai investasi tinggi.'),
(4, 'PT Surya Megah Sentosa', '031-5678910', 'pemasaran@suryamegah.id', 'Jl. HR Muhammad No. 88, Surabaya', 'Pengembang kawasan terpadu berstandar internasional dengan fasilitas keluarga lengkap.');

-- Data Awal Perumahan
INSERT INTO housing_estates (id, developer_id, name, address, city, description, latitude, longitude, image_url, is_featured) VALUES
(1, 1, 'Graha Kemang Asri', 'Jl. Kemang Timur Dalam No. 19, Bangka, Mampang Prapatan', 'Jakarta Selatan', 'Hunian tropis kontemporer dua lantai di kawasan strategis Jakarta Selatan dengan material batu travertine hangat dan keamanan 24 jam.', -6.2607000, 106.8142000, '../src/assets/images/estate_asri_kemang_1796052076074.jpg', 1),
(2, 2, 'Dago Pakar Residence', 'Jl. Bukit Pakar Timur Kav. 24, Cimenyan', 'Bandung', 'Klaster perumahan eksklusif di perbukitan Dago Utara dengan panorama pegunungan yang sejuk dan asri.', -6.8632000, 107.6327000, '../src/assets/images/estate_dago_hillside_1796052075726.jpg', 1),
(3, 3, 'Taman Sari Jogja', 'Jl. Kaliurang KM 9.5, Ngaglik, Sleman', 'Yogyakarta', 'Kawasan hunian Jawa modern yang tenang dengan taman halaman luas dan beranda kayu terbuka.', -7.7470000, 110.3712000, '../src/assets/images/estate_jogja_serene_1796052076379.jpg', 1),
(4, 1, 'The Zora BSD Avenue', 'Jl. BSD Boulevard Utara No. 7, Pagedangan', 'Tangerang Selatan', 'Rumah bandar minimalis modern dengan jalur pejalan kaki rindang dan tata letak ruang fleksibel.', -6.2945000, 106.6438000, '../src/assets/images/estate_bsd_avenue_1796052076568.jpg', 1),
(5, 4, 'CitraLand Pakuwon Asri', 'Jl. Raya Lakarsantri No. 105, Sambikerep', 'Surabaya', 'Perumahan keluarga modern di Surabaya Barat dengan fasad batu alam krem dan akses cepat ke jalan tol.', -7.2892000, 112.6584000, '../src/assets/images/estate_citraland_bay_1796052077344.jpg', 1),
(6, 4, 'Candi Golf Vista', 'Jl. Jangli Boulevard No. 32, Candisari', 'Semarang', 'Kawasan residensial berkonsep resor di perbukitan selatan Semarang dengan pemandangan kota.', -7.0285000, 110.4281000, '../src/assets/images/hero_modern_residence_1796052075630.jpg', 1);

-- Data Awal Unit Rumah
INSERT INTO house_units (estate_id, type_name, price, land_area, building_area, bedrooms, bathrooms, availability_status, stock) VALUES
(1, 'Tipe 120/140 (Cendana)', 2850000000, 140, 120, 3, 3, 'Tersedia', 5),
(1, 'Tipe 160/180 (Mahoni)', 3650000000, 180, 160, 4, 4, 'Terbatas', 2),
(2, 'Tipe 90/120 (Pinus)', 1650000000, 120, 90, 3, 2, 'Tersedia', 7),
(2, 'Tipe 145/200 (Cemara)', 2450000000, 200, 145, 4, 3, 'Terbatas', 3),
(3, 'Tipe 45/90 (Srikandi)', 685000000, 90, 45, 2, 1, 'Tersedia', 12),
(3, 'Tipe 70/120 (Arjuna)', 945000000, 120, 70, 3, 2, 'Tersedia', 6),
(4, 'Tipe 75/84 (Kana)', 1420000000, 84, 75, 3, 2, 'Tersedia', 9),
(5, 'Tipe 65/105 (Lestari)', 1180000000, 105, 65, 3, 2, 'Tersedia', 8),
(6, 'Tipe 85/120 (Bukit Asri)', 1250000000, 120, 85, 3, 2, 'Tersedia', 6);

-- Data Awal Fasilitas
INSERT INTO facilities (estate_id, name, category, description) VALUES
(1, 'Keamanan Gerbang Tunggal 24 Jam', 'Keamanan', 'Penjagaan petugas keamanan dan CCTV terpadu.'),
(1, 'Kolam Renang & Clubhouse', 'Olahraga', 'Fasilitas rekreasi privat khusus penghuni.'),
(2, 'Jalur Lari Lintas Alam', 'Olahraga', 'Lintasan lari sepanjang 1,5 km mengelilingi area hijau.'),
(3, 'Pendopo Komunitas Warga', 'Sosial', 'Balai pertemuan bernuansa kayu untuk acara warga.'),
(4, 'Akses Jalan Tol & Stasiun Terdekat', 'Aksesibilitas', 'Berjarak 8 menit menuju gerbang tol dan stasiun.'),
(5, 'Danau Buatan & Taman Refleksi', 'Ruang Terbuka', 'Area santai tepi air untuk keluarga.'),
(6, 'Lapangan Tenis & Taman Tropis', 'Olahraga', 'Sarana olahraga luar ruangan di perbukitan.');

-- Akun Awal (Kata sandi: admin123 dan user123 menggunakan password_hash BCRYPT)
INSERT INTO users (id, full_name, email, password_hash, phone, role) VALUES
(1, 'Administrator HomeFinder', 'admin@homefinder.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '081100001111', 'admin'),
(2, 'Budi Santoso', 'budi@homefinder.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '081234567890', 'pengguna');
