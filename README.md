# Ruma — Homefinder

Aplikasi pencarian perumahan dengan React, Vite, dan Tailwind CSS v4 di `frontend/`, serta API REST Express.js dan MySQL di `backend/`. Front-end dan back-end dijalankan secara terpisah.

## Menyiapkan database

1. Pastikan MySQL 8.0 atau lebih baru aktif. Dump menggunakan collation `utf8mb4_0900_ai_ci`.
2. Buat database `db_homefinder` di phpMyAdmin, pilih database tersebut, lalu impor file `db_homefinder (1).sql`.
3. Salin `backend/.env.example` sebagai `backend/.env` dan sesuaikan kredensial MySQL.

API akun dan interaksi memakai kolom skema aktif: `users.id_user/nama/email/password/no_hp/role`, `favorites.id_favorit/id_user/id_perumahan/tanggal_favorit`, dan `inquiries.id_inquiry/id_user/id_perumahan/pesan/tanggal_inquiry/status`. Beberapa file dump lama dalam repo memakai nama kolom berbeda; pastikan database yang dikonfigurasi untuk API memiliki skema aktif tersebut.

Portal Mitra Pengembang memerlukan migrasi tambahan satu kali setelah skema aktif tersedia: jalankan [`backend/migrations/001_developer_portal.sql`](./backend/migrations/001_developer_portal.sql) pada `db_homefinder`. Migrasi menambahkan tautan akun nullable dan unik pada tabel `developers`, serta memastikan status inquiry dan survei menerima status tindak lanjut. Pengguna login otomatis memperoleh profil mitra baru saat membuka portal; admin juga dapat mengaitkan akun ke data developer yang sudah ada lewat Dashboard Admin → Pengembang → Tautan Akun Portal. Portal menampilkan daftar perumahan publik, tetapi pengubahan promo, listing baru, dan data prospek tetap dibatasi pada developer milik akun login.

## Menjalankan aplikasi

Jalankan dua terminal dari folder proyek.

**Terminal 1 — API:**

```powershell
cd backend
npm install
npm run dev
```

**Terminal 2 — web:**

```powershell
cd frontend
npm install
npm run dev
```

Buka alamat Vite yang ditampilkan (biasanya `http://localhost:5173`). API berjalan di `http://localhost:4000`; Vite meneruskan permintaan `/api` ke API tersebut.

Pengunjung baru membuka Welcome Page di `/` untuk masuk atau mendaftar. Tautan “Lihat dulu sebagai Tamu” menuju Beranda (`/#/beranda`); sesi yang masih aktif saat membuka `/` akan langsung diarahkan ke Beranda. Keluar menghapus sesi dan mengembalikan pengunjung ke Welcome Page.

## Pencarian dan peta Pulau Bangka

Halaman Cari Perumahan dan Peta Perumahan mengambil data katalog melalui `/homefinder-api`, yang diteruskan Vite ke API `localhost:4000`. Endpoint daftar mengembalikan data perumahan beserta array `units` dan `fasilitas`, dengan pagination 100 per halaman; UI memuat semua halaman dan menormalkan kolom SQL sebelum ditampilkan. Filter mendukung kata kunci, lokasi, tipe/status unit, dan rentang harga. Koordinat yang kosong, tidak valid, atau di luar Pulau Bangka dilewati agar marker tidak salah posisi. Jika API gagal atau belum memiliki data di wilayah tersebut, halaman memakai data pratinjau yang ditandai sebagai contoh untuk Pangkalpinang, Sungailiat, Koba, dan Muntok. Peta dimulai dari sekitar Pangkalpinang.

Untuk UI HomeFinder di root proyek, jalankan `npx vite --host localhost --port 5173` dari terminal root dan jalankan API MySQL di terminal lain dari folder `backend/` dengan `npm run dev`. Buka atau muat ulang `http://localhost:5173`.

## Fitur saat ini

- Pencarian perumahan berdasarkan nama atau lokasi.
- Filter tipe dan status unit, rentang harga, lokasi, dan kata kunci.
- Kartu ringkasan harga awal dan unit, detail tipe rumah, fasilitas, lokasi peta, dan kontak developer.
- API katalog dengan pagination dan endpoint detail perumahan beserta unit serta fasilitasnya.
- Peta detail menampilkan radius 1 km/3 km dan landmark Bangka terdekat dengan estimasi jarak garis lurus; peta utama menyediakan toggle radius 2 km dari perumahan terpilih.
- Batas area perumahan memakai GeoJSON dari kolom spasial `housing_estates.area_sekitar`; peta utama dapat menyaring perumahan yang berada dalam poligon tersebut.
- Peta utama menyediakan pin lokasi perangkat/pilihan peta, status cakupan poligon, ringkasan tipe dan rentang harga, serta daftar 113 perumahan terurut menurut jarak.
- Pendaftaran dan login tersimpan pada MySQL; kata sandi baru disimpan dalam bentuk hash.
- Favorit dan inquiry terhubung ke akun pengguna dan disimpan pada tabel MySQL.
- Inquiry memerlukan login karena kolom `inquiries.id_user` wajib diisi.
- Mode pratinjau dengan indikator saat API/database belum tersedia.
- Endpoint autentikasi `/api/register`, `/api/login` (beserta alias `/api/auth/*`), favorit `/api/favorites`, dan inquiry `/api/inquiries`.
- Endpoint katalog `GET /api/health`, `GET /api/estates`, dan `GET /api/estates/:id`.

## Penilaian skema dan pengembangan berikutnya

Skema relasionalnya konsisten untuk katalog dan mempunyai relasi foreign key yang tepat. Beberapa hal yang sebaiknya ditambahkan sebelum dipakai lebih luas:

- Foto perumahan/unit (tabel media atau URL penyimpanan) dan informasi promosi.
- Kolom wilayah yang terstruktur, alamat lengkap, serta indeks lokasi untuk pencarian/peta.
- Batasan unik gabungan `(id_user, id_perumahan)` pada `favorites` agar satu hunian tidak tersimpan berulang.
- Indeks untuk kolom yang sering difilter (misalnya harga, tipe, status unit, dan koordinat); status unit sebaiknya memakai nilai yang tervalidasi.
- Notifikasi inquiry serta penyimpanan balasan pengembang; tabel `inquiries` aktif saat ini hanya memiliki kolom status dan pesan.
- Pengujian tambahan dan optimasi indeks saat volume data katalog bertambah.

PDF proposal terlampir berupa dokumen berbasis gambar, sehingga isi teksnya tidak dapat diverifikasi dari lingkungan ini; penilaian di atas didasarkan pada dump SQL yang diberikan.
