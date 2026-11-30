# Ruma — Homefinder

Aplikasi pencarian perumahan dengan React, Vite, dan Tailwind CSS v4 di `frontend/`, serta API REST Express.js dan MySQL di `backend/`. Front-end dan back-end dijalankan secara terpisah.

## Menyiapkan database

1. Pastikan MySQL 8.0 atau lebih baru aktif. Dump menggunakan collation `utf8mb4_0900_ai_ci`.
2. Buat database `db_homefinder` di phpMyAdmin, pilih database tersebut, lalu impor file `db_homefinder (1).sql`.
3. Salin `backend/.env.example` sebagai `backend/.env` dan sesuaikan kredensial MySQL.

Dump berisi tabel developers, housing_estates, house_units, facilities, users, favorites, dan inquiries beserta primary key, foreign key, unique email, dan aturan penghapusan terkait. Skema awal cocok untuk prototipe pencarian hunian. Data yang disertakan masih satu perumahan di Pangkalpinang dengan dua unit; aplikasi menampilkan data contoh yang sama selama API/database belum tersambung.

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

## Fitur saat ini

- Pencarian perumahan berdasarkan nama atau lokasi.
- Filter tipe rumah, harga maksimal, dan jumlah kamar; pengurutan harga/nama.
- Kartu ringkasan harga awal dan unit, detail tipe rumah, fasilitas, lokasi peta, dan kontak developer.
- Favorit tersimpan di browser menggunakan localStorage.
- Mode pratinjau dengan indikator saat API/database belum tersedia.
- Endpoint `GET /api/health`, `GET /api/estates`, dan `GET /api/estates/:id`.

## Penilaian skema dan pengembangan berikutnya

Skema relasionalnya konsisten untuk katalog dan mempunyai relasi foreign key yang tepat. Beberapa hal yang sebaiknya ditambahkan sebelum dipakai lebih luas:

- Foto perumahan/unit (tabel media atau URL penyimpanan) dan informasi promosi.
- Kolom wilayah yang terstruktur, alamat lengkap, serta indeks lokasi untuk pencarian/peta.
- Batasan unik gabungan `(id_user, id_perumahan)` pada `favorites` agar satu hunian tidak tersimpan berulang.
- Indeks untuk kolom yang sering difilter (misalnya harga, tipe, status unit, dan koordinat); status unit sebaiknya memakai nilai yang tervalidasi.
- Login/registrasi, kata sandi yang disimpan sebagai hash, dan otorisasi admin untuk pengelolaan katalog.
- Alur inquiry yang mengharuskan pengguna masuk, notifikasi, serta status tindak lanjut.
- Pagination dan pengujian lebih lanjut saat volume data katalog bertambah.

PDF proposal terlampir berupa dokumen berbasis gambar, sehingga isi teksnya tidak dapat diverifikasi dari lingkungan ini; penilaian di atas didasarkan pada dump SQL yang diberikan.
