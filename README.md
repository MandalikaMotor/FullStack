# 🏍️ Mandalika Motor — FullStack

## 📌 Deskripsi Proyek

Aplikasi web kasir dan manajemen untuk **Bengkel Mandalika Motor** (jasa servis dan penjualan sparepart motor). Aplikasi ini dipakai oleh dua peran:

- **Kasir** mencatat transaksi, memproses pembayaran digital, memindai nota dengan OCR, dan melihat laporan harian.
- **Owner** memantau seluruh transaksi, mengelola stok sparepart dan akun kasir, serta meninjau transaksi yang terdeteksi anomali.

Aplikasi terdiri dari **frontend React (Vite)** dan **backend Express.js** dengan database **PostgreSQL**. Tiga fitur cerdas (OCR nota, rekomendasi Market Basket, dan deteksi anomali) dilayani oleh **layanan AI terpisah** yang dipanggil lewat HTTP oleh backend.

## 🌐 Demo

Aplikasi sudah di-deploy dan bisa diakses di:

**👉 [https://mandalika-motor.vercel.app](https://mandalika-motor.vercel.app/)**

### 🔑 Akun Demo

Gunakan akun berikut untuk mencoba aplikasi:

| Peran | Username | Password |
|---|---|---|
| Owner | `owner` | `7ac537112ad1c63d00b45b099dcd225f5c1b` |
| Kasir | `irbil` | `MM-1d1c731b65` |

> Akun ini khusus untuk demo dan percobaan. Jangan mengubah atau menghapus data penting saat mencobanya.

## ✨ Fitur Utama

| Fitur | Kasir | Owner | Keterangan |
|---|:---:|:---:|---|
| Login berbasis JWT | ✅ | ✅ | Token berlaku 8 jam secara default |
| Pembayaran kasir | ✅ | ✅ | Pembayaran QRIS dan VA BCA lewat Midtrans Snap |
| Riwayat transaksi | ✅ | ✅ | Daftar nota beserta status pembayaran |
| Stok sparepart | Lihat | Kelola | Tambah, ubah, restock, dan hapus hanya untuk Owner |
| Laporan transaksi | ✅ | ✅ | Periode harian, mingguan, bulanan, atau rentang kustom; bisa dicetak ke PDF |
| Scan OCR nota | ✅ | — | Unggah foto atau PDF nota (maks. 10 MB) untuk dibaca layanan OCR |
| Rekomendasi Market Basket | ⚠️ | ⚠️ | Saran sparepart tambahan berdasarkan isi keranjang. Belum tampil di versi deploy, lihat [Catatan dan Keterbatasan](#️-catatan-dan-keterbatasan) |
| Deteksi anomali | — | ✅ | Peninjauan transaksi mencurigakan, dengan penjelasan dari AI |
| Kelola akun kasir | — | ✅ | Tambah, ubah, reset password, dan hapus akun kasir |
| Pengaturan | — | ✅ | Profil bengkel, aturan kasir, dan format struk |

## 🧱 Tech Stack

| Bagian | Teknologi |
|---|---|
| Frontend | React 19, Vite, React Router, Tailwind CSS 4, Recharts, Axios, Lucide React, Motion, Tesseract.js |
| Backend | Node.js, Express 5, `pg` (PostgreSQL), JSON Web Token, bcryptjs, Multer, CORS, dotenv |
| Pembayaran | Midtrans Snap (`midtrans-client`) |
| Database | PostgreSQL (schema `app`, zona waktu `Asia/Jakarta`) |
| Deployment frontend | Vercel (lihat `frontend/vercel.json`) |

## 📁 Struktur Repository

```
FullStack/
├── package.json                 # Dependensi tingkat root
├── .gitignore
├── backend/
│   ├── package.json
│   ├── check-*.js               # Skrip bantu untuk memeriksa skema dan aturan DB
│   └── src/
│       ├── app.js               # Entry point Express
│       ├── config/              # Koneksi PostgreSQL, JWT, Midtrans, sertifikat CA
│       ├── middleware/          # authMiddleware, roleMiddleware
│       ├── routes/              # Definisi endpoint per modul
│       └── controllers/         # Logika bisnis per modul
└── frontend/
    ├── package.json
    ├── vite.config.js
    ├── vercel.json              # Rewrite SPA ke index.html
    ├── public/                  # Logo dan gambar latar
    └── src/
        ├── App.jsx              # Rute dan menu berdasarkan peran
        ├── components/          # Modal, badge status, date picker, dsb.
        ├── layouts/             # DashboardLayout, AuthLayout
        ├── pages/
        │   ├── auth/            # Login, Register
        │   ├── kasir/           # OCR nota, dashboard kasir
        │   ├── owner/           # Dashboard, akun kasir, anomali, pengaturan
        │   └── shared/          # Transaksi, riwayat, stok, laporan
        ├── services/            # api.js (Axios), aiAnomalyService.js
        └── utils/               # Format Rupiah, aturan Market Basket, store sparepart
```

## 🚀 Cara Menjalankan

**Prasyarat**

- Node.js 20 atau lebih baru dan npm
- Database PostgreSQL dengan schema `app` yang sudah terisi tabelnya (lihat bagian [Database](#️-database))
- Akun Midtrans (mode Sandbox cukup untuk pengembangan)
- *(Opsional)* URL layanan AI untuk OCR, Market Basket, dan deteksi anomali

### 1. Clone repository

```bash
git clone <url-repository-anda>
cd FullStack
```

### 2. Siapkan backend

```bash
cd backend
npm install
```

Buat file `backend/.env` (jangan di-commit; sudah diabaikan oleh `.gitignore`):

```env
# Server
PORT=3000

# PostgreSQL
PG_HOST=your-db-host
PG_PORT=5432
PG_USER=your-db-user
PG_PASSWORD=your-db-password
PG_DATABASE=postgres

# JWT
JWT_SECRET=isi-dengan-string-acak-yang-panjang
JWT_EXPIRES_IN=8h

# Midtrans
MIDTRANS_SERVER_KEY=SB-Mid-server-xxxxxxxx
MIDTRANS_IS_PRODUCTION=false

# Layanan AI (opsional, lihat tabel di bawah)
OCR_SERVICE_URL=
OCR_API_KEY=
MARKET_BASKET_SERVICE_URL=
MARKET_BASKET_API_KEY=
ANOMALY_SERVICE_URL=
ANOMALY_API_KEY=
```

Jalankan server:

```bash
npm run dev      # mode pengembangan, restart otomatis
# atau
npm start        # mode biasa
```

Server berjalan di `http://localhost:3000`. Buka alamat itu di browser; respons `Backend Mandalika Motor V2 berjalan!` menandakan server aktif. Untuk menguji koneksi database, jalankan `node src/config/testConnection.js`.

### 3. Siapkan frontend

Buka terminal baru:

```bash
cd frontend
npm install
```

Buat file `frontend/.env`:

```env
VITE_API_URL=http://localhost:3000
```

Jika `VITE_API_URL` tidak diisi, frontend memakai `http://localhost:3000`. Akhiran `/api` boleh ada ataupun tidak.

Jalankan frontend:

```bash
npm run dev
```

Buka `http://localhost:5173` (alamat persis tampil di terminal), lalu login dengan akun yang sudah ada di tabel `app.users`.

### 4. Perintah lain (frontend)

```bash
npm run build     # build produksi ke folder dist/
npm run preview   # pratinjau hasil build
npm run lint      # cek kode dengan ESLint
```

## 🔐 Variabel Lingkungan

| Variabel | Wajib | Fungsi |
|---|:---:|---|
| `PORT` | Tidak | Port backend (default `3000`) |
| `PG_HOST`, `PG_PORT`, `PG_USER`, `PG_PASSWORD`, `PG_DATABASE` | Ya | Koneksi PostgreSQL |
| `JWT_SECRET` | Ya | Kunci penandatangan token |
| `JWT_EXPIRES_IN` | Tidak | Masa berlaku token (default `8h`) |
| `MIDTRANS_SERVER_KEY` | Ya | Server key Midtrans |
| `MIDTRANS_IS_PRODUCTION` | Tidak | `true` untuk produksi, selain itu Sandbox |
| `OCR_SERVICE_URL`, `OCR_API_KEY` | Untuk fitur OCR | Endpoint dan kunci layanan OCR nota |
| `MARKET_BASKET_SERVICE_URL`, `MARKET_BASKET_API_KEY` | Untuk rekomendasi | Endpoint dan kunci layanan Market Basket |
| `ANOMALY_SERVICE_URL`, `ANOMALY_API_KEY` | Untuk deteksi anomali | Endpoint dan kunci layanan anomali |
| `VITE_API_URL` | Tidak | URL backend untuk frontend (default `http://localhost:3000`) |

Jika URL layanan AI kosong, backend mengembalikan galat yang jelas (OCR dan Market Basket) atau melewati analisis (anomali). Fitur lain tetap berjalan.

## 🗄️ Database

Backend memakai schema `app` di PostgreSQL dengan koneksi SSL (sertifikat CA ada di `backend/src/config/prod-ca-2021.crt`, cocok untuk Supabase). Tabel yang dipakai kode:

| Tabel | Fungsi |
|---|---|
| `users` | Akun Owner dan Kasir (`password_hash`, `role`, `status`, `deleted_at`) |
| `spare_parts` | Master sparepart: SKU, kategori, harga beli, harga jual, stok, stok cadangan (`reserved_stock`) |
| `transactions` | Header nota: nomor invoice, total, metode bayar, status pembayaran |
| `transaction_items` | Rincian item tiap nota |
| `payments` | Catatan pembayaran Midtrans (`order_id`, `snap_token`, `redirect_url`) |
| `stock_movements` | Riwayat pergerakan stok |
| `transaction_anomalies` | Hasil deteksi anomali dan status tinjauan Owner |

> File SQL pembuatan tabel **tidak disertakan** di repository ini. Pastikan skema sudah tersedia sebelum menjalankan backend. Skrip `backend/check-*.js` membantu memeriksa constraint dan aturan pada tabel `payments` dan `transactions`.

## 🔌 Ringkasan API

Semua endpoint berawalan `/api`. Selain login dan webhook Midtrans, semua endpoint memerlukan header `Authorization: Bearer <token>`.

| Modul | Endpoint | Peran |
|---|---|---|
| Auth | `POST /auth/login` | Publik |
| Kasir | `GET`, `POST /kasir`, `PUT /kasir/:id`, `PATCH /kasir/:id/reset-password`, `DELETE /kasir/:id` | Owner |
| Sparepart | `GET /spare-parts` | Owner, Kasir |
| Sparepart | `POST /spare-parts`, `PUT /spare-parts/:id`, `PATCH /spare-parts/:id/restock`, `DELETE /spare-parts/:id`, `PATCH /spare-parts/category` | Owner |
| Transaksi | `GET`, `POST /transactions` | Owner, Kasir |
| Pembayaran | `POST /payments/create`, `GET /payments/:order_id/status` | Login |
| Pembayaran | `POST /payments/notification` | Webhook Midtrans |
| OCR | `POST /ocr/nota` (form-data, field `file`) | Owner, Kasir |
| Market Basket | `POST /ai/market-basket/recommend` | Owner, Kasir |
| Anomali | `GET /anomalies?period=7\|14\|30`, `POST /anomalies/ai/anomaly-detail`, `PATCH /anomalies/:id/status` | Owner |

## 💳 Alur Pembayaran

1. Kasir menyusun nota di halaman **Pembayaran Kasir** dan memilih metode **QRIS** atau **VA BCA**.
2. Frontend memanggil `POST /api/payments/create`. Backend membuat transaksi `pending` dan menerima `snap_token` dari Midtrans.
3. Pelanggan membayar lewat Midtrans Snap.
4. Midtrans memanggil `POST /api/payments/notification` (webhook), dan frontend dapat memeriksa `GET /api/payments/:order_id/status`. Status transaksi diperbarui menjadi `paid` atau `failed`.
5. Setelah transaksi tersimpan, backend memicu analisis anomali di layanan AI (jika dikonfigurasi).

Untuk pengembangan lokal, webhook Midtrans memerlukan URL publik (misalnya lewat tunnel seperti ngrok) yang diatur di dashboard Midtrans. Tanpa itu, gunakan pengecekan status dari frontend.

## 🤖 Layanan AI Eksternal

Backend hanya meneruskan permintaan ke layanan terpisah, dengan header `X-API-Key` bila kunci diisi.

| Layanan | Endpoint yang dipanggil | Dipakai oleh |
|---|---|---|
| OCR Nota | `POST {OCR_SERVICE_URL}/ocr-nota` | Halaman Scan OCR Nota (Kasir) |
| Market Basket | `POST {MARKET_BASKET_SERVICE_URL}/recommend` | Rekomendasi di halaman Pembayaran Kasir |
| Deteksi Anomali | `POST {ANOMALY_SERVICE_URL}<endpoint>` | Halaman Deteksi Anomali (Owner) |

Kode layanan-layanan ini tidak ada di repository ini. Analisis data yang mendasari fitur anomali dan Market Basket ada di repository terpisah **DataScience** (`MandalikaMotor/DataScience`).

## 👥 Hak Akses Peran

| Halaman | Rute | Kasir | Owner |
|---|---|:---:|:---:|
| Dashboard | `/kasir/dashboard`, `/owner/dashboard` | ✅ | ✅ |
| Pembayaran Kasir | `/kasir/transaksi` | ✅ | ✅ |
| Riwayat Transaksi | `/riwayat` | ✅ | ✅ |
| Suku Cadang | `/stok` | ✅ (lihat) | ✅ (kelola) |
| Laporan Transaksi | `/laporan` | ✅ (harian) | ✅ (semua periode) |
| Scan OCR Nota | `/kasir/ocr-nota` | ✅ | — |
| Kelola Akun Kasir | `/owner/akun` | — | ✅ |
| Deteksi Anomali | `/owner/anomali` | — | ✅ |
| Pengaturan | `/owner/pengaturan` | — | ✅ |

Pembatasan ini dijaga di dua sisi: `ProtectedRoute` di frontend dan `roleMiddleware` di backend.

## 🌐 Deployment

- **Frontend:** saat ini berjalan di Vercel pada [mandalika-motor.vercel.app](https://mandalika-motor.vercel.app/). Untuk deploy sendiri, build dengan `npm run build` dan deploy folder `dist/` ke Vercel. `vercel.json` sudah mengarahkan semua rute ke `index.html` agar React Router berfungsi. Set `VITE_API_URL` ke URL backend produksi.
- **Backend:** jalankan `npm start` di server Node.js mana pun, dengan semua variabel lingkungan di atas. Set `MIDTRANS_IS_PRODUCTION=true` dan gunakan server key produksi saat siap live.

## ⚠️ Catatan dan Keterbatasan

- Halaman **Register** belum terhubung ke backend (tidak ada endpoint pendaftaran). Akun Kasir dibuat oleh Owner lewat menu **Kelola Akun Kasir**, dan akun Owner dibuat langsung di database.
- Halaman **Pengaturan** menyimpan konfigurasi di sisi klien dan belum memakai endpoint backend.
- Daftar anomali di-cache di `localStorage` (kunci `mandalika_owner_anomalies_v3`) untuk menampilkan lencana jumlah anomali yang belum ditinjau.
- Metode pembayaran yang tersedia saat ini hanya QRIS dan VA BCA.
- **Rekomendasi Market Basket belum tampil di versi deploy.** Backend berhasil menghubungi layanan Market Basket, tetapi layanan membalas status `422` (data permintaan ditolak oleh validasi), sehingga panel "Sering dibeli bersamaan" di halaman Pembayaran Kasir tidak muncul. Fitur ini berjalan normal saat dijalankan secara lokal. Penyebab pastinya masih dalam penelusuran. Fitur lain, termasuk transaksi dan pembayaran, tidak terpengaruh. Kegagalan ini tidak menampilkan pesan di antarmuka: frontend hanya mengosongkan rekomendasi dan tidak ada aturan cadangan di sisi klien (`MARKET_BASKET_RULES` masih kosong).
- Belum ada pengujian otomatis (`npm test` di backend masih placeholder).
- Jangan pernah meng-commit file `.env`, server key Midtrans, atau kredensial database.

## 🛠️ Skrip Bantu Backend

Dijalankan dari folder `backend/` dengan `.env` yang sudah terisi:

```bash
node src/config/testConnection.js     # uji koneksi database
node check-payment-schema.js          # periksa skema tabel payments
node check-payment-constraints.js     # daftar constraint payments dan transactions
node check-payment-rules.js           # periksa aturan pembayaran
node check-item-rules.js              # periksa aturan item transaksi
node check-transaction-items.js       # periksa isi transaction_items
```
