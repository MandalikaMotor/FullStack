# Mandalika Motor — Fullstack

## 📌 Deskripsi Proyek

Aplikasi web kasir dan manajemen untuk **Bengkel Mandalika Motor** (jasa servis dan penjualan sparepart motor). Aplikasi ini terdiri dari frontend React dan backend Express dengan database PostgreSQL. Kasir mencatat transaksi dan pembayaran, sedangkan owner memantau penjualan, stok, akun kasir, serta transaksi yang ditandai anomali. Beberapa fitur cerdas (OCR nota, rekomendasi Market Basket, deteksi anomali) terhubung ke layanan AI terpisah.

## 🎯 Tujuan

- Mempercepat pencatatan transaksi servis dan penjualan sparepart di kasir.
- Mendukung pembayaran tunai dan non-tunai (QRIS dan Virtual Account) lewat Midtrans.
- Menjaga stok sparepart tetap akurat melalui pencatatan pergerakan stok otomatis.
- Membantu owner menemukan transaksi mencurigakan dan menindaklanjutinya.
- Memberi rekomendasi sparepart pendamping saat kasir menyusun nota.

## ✨ Fitur Utama

| Fitur | Deskripsi | Akses |
|---|---|---|
| 🔐 Login berbasis peran | Autentikasi JWT (masa berlaku default 8 jam) dengan dua peran: `owner` dan `kasir` | Semua |
| 🧾 Pembayaran Kasir | Pembuatan nota berisi sparepart dan jasa, pembayaran tunai atau Midtrans (QRIS, VA BCA) | Owner, Kasir |
| 📷 Scan OCR Nota | Unggah foto atau PDF nota (maks. 10 MB) untuk dibaca menjadi item transaksi | Kasir |
| 🕘 Riwayat Transaksi | Daftar transaksi beserta status pembayaran | Owner, Kasir |
| 📦 Suku Cadang | Lihat stok; tambah, ubah, restock, dan hapus sparepart | Lihat: Owner, Kasir. Ubah: Owner |
| 📊 Laporan Transaksi | Laporan dengan pratinjau sebelum dicetak atau diunduh | Owner, Kasir |
| 🚨 Deteksi Anomali | Daftar transaksi anomali, penjelasan AI, dan keputusan owner | Owner |
| 🛒 Rekomendasi Market Basket | Saran sparepart yang sering dibeli bersamaan dengan item di keranjang | Owner, Kasir |
| 👥 Kelola Akun Kasir | Pengelolaan akun kasir | Owner |
| ⚙️ Pengaturan | Pengaturan aplikasi | Owner |

## 🧰 Tech Stack

**Frontend:** React 19 · Vite · React Router · Tailwind CSS 4 · Recharts · Axios · Motion · Lucide React · Tesseract.js

**Backend:** Node.js · Express 5 · PostgreSQL (`pg`) · JWT (`jsonwebtoken`) · bcryptjs · Multer · Midtrans Client · dotenv

**Layanan eksternal:** Midtrans Snap (pembayaran), layanan AI untuk OCR, Market Basket, dan Anomali (dipanggil lewat HTTP)

## 📁 Struktur Repository

```
Fullstack/
├── package.json
├── .gitignore
├── backend/
│   ├── package.json
│   ├── check-*.js                  # Skrip bantu pengecekan skema dan aturan DB
│   └── src/
│       ├── app.js                  # Entry point Express
│       ├── config/                 # Koneksi PostgreSQL, JWT, Midtrans
│       ├── controllers/            # auth, sparePart, transaction, payment, ocr, marketBasket, anomaly
│       ├── middleware/             # authMiddleware, roleMiddleware
│       └── routes/                 # Definisi endpoint API
└── frontend/
    ├── package.json
    ├── vite.config.js
    ├── index.html
    ├── public/                     # Logo dan gambar latar
    └── src/
        ├── App.jsx                 # Routing dan menu per peran
        ├── components/             # Modal pembayaran, laporan, badge status, dll.
        ├── layouts/                # DashboardLayout, AuthLayout
        ├── pages/
        │   ├── auth/               # Login, Register
        │   ├── kasir/              # DashboardKasir, OcrNotaKasir
        │   ├── owner/              # DashboardOwner, KelolaAkunKasir, DeteksiAnomali, Pengaturan
        │   └── shared/             # TransaksiKasir, RiwayatTransaksi, StokSparepart, LaporanTransaksi
        ├── services/               # api.js, aiAnomalyService.js
        └── utils/                  # formatRupiah, sparepartStore, marketBasketRules
```

## 🔌 Endpoint API

Semua endpoint berawalan `http://localhost:3000` secara default. Selain login dan notifikasi Midtrans, endpoint memerlukan header `Authorization: Bearer <token>`.

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| POST | `/api/auth/login` | Publik | Login dan menerima token JWT |
| GET | `/api/spare-parts` | Owner, Kasir | Daftar sparepart |
| POST | `/api/spare-parts` | Owner | Tambah sparepart |
| PUT | `/api/spare-parts/:id` | Owner | Ubah sparepart |
| PATCH | `/api/spare-parts/:id/restock` | Owner | Tambah stok |
| DELETE | `/api/spare-parts/:id` | Owner | Hapus sparepart |
| GET | `/api/transactions` | Owner, Kasir | Daftar transaksi |
| POST | `/api/transactions` | Owner, Kasir | Buat transaksi (tunai) |
| POST | `/api/payments/create` | Login | Buat pembayaran Midtrans |
| POST | `/api/payments/notification` | Publik (webhook Midtrans) | Menerima notifikasi status pembayaran |
| GET | `/api/payments/:order_id/status` | Login | Cek status pembayaran |
| POST | `/api/ocr/nota` | Owner, Kasir | Baca nota dari gambar atau PDF |
| POST | `/api/ai/market-basket/recommend` | Owner, Kasir | Rekomendasi sparepart |
| GET | `/api/anomalies` | Owner | Daftar anomali |
| POST | `/api/anomalies/ai/anomaly-detail` | Owner | Penjelasan AI untuk satu anomali |
| PATCH | `/api/anomalies/:id/status` | Owner | Perbarui status tinjauan anomali |

## 🗄️ Database

Backend memakai PostgreSQL dengan schema `app` dan zona waktu `Asia/Jakarta`. Koneksi memakai SSL dengan sertifikat CA yang disimpan di `backend/src/config/prod-ca-2021.crt`. Tabel yang digunakan:

- `users`
- `spare_parts`
- `transactions`
- `transaction_items`
- `payments`
- `stock_movements`
- `transaction_anomalies`

Pembuatan transaksi dan pengurangan stok dijalankan dalam satu transaksi database (`BEGIN`/`COMMIT`). Untuk pembayaran Midtrans, stok dan status baru dikonfirmasi saat notifikasi `settlement` diterima.

## 🚀 Cara Menjalankan

**Prasyarat:** Node.js 18+ (backend memakai `fetch` bawaan), npm, database PostgreSQL yang sudah berisi schema `app`, dan akun Midtrans (sandbox cukup untuk pengembangan).

### 1. Clone Repository

```bash
git clone <url-repository-kamu>
cd Fullstack
```

### 2. Jalankan Backend

```bash
cd backend
npm install
```

Buat file `backend/.env`:

```env
PORT=3000

# Database PostgreSQL
PG_HOST=
PG_PORT=5432
PG_USER=
PG_PASSWORD=
PG_DATABASE=postgres

# Autentikasi
JWT_SECRET=
JWT_EXPIRES_IN=8h

# Midtrans
MIDTRANS_SERVER_KEY=
MIDTRANS_IS_PRODUCTION=false

# Layanan AI (opsional, fitur terkait nonaktif jika kosong)
OCR_SERVICE_URL=
OCR_API_KEY=
MARKET_BASKET_SERVICE_URL=
MARKET_BASKET_API_KEY=
ANOMALY_SERVICE_URL=
ANOMALY_API_KEY=
```

Lalu jalankan:

```bash
npm run dev      # mode pengembangan (auto-reload)
# atau
npm start
```

Cek di browser: `http://localhost:3000` akan menampilkan pesan bahwa backend berjalan.

### 3. Jalankan Frontend

```bash
cd frontend
npm install
```

Buat atau sesuaikan `frontend/.env`:

```env
VITE_API_URL=http://localhost:3000
VITE_MIDTRANS_IS_PRODUCTION=false
# Opsional, untuk membuka Snap popup langsung di halaman kasir
# VITE_MIDTRANS_CLIENT_KEY=
```

Lalu jalankan:

```bash
npm run dev
```

### 4. Buka di Browser

```
http://localhost:5173
```

Alamat ini adalah port bawaan Vite. Gunakan alamat yang tampil di terminal jika berbeda.

### Perintah Lain (Frontend)

```bash
npm run build     # build produksi
npm run preview   # pratinjau hasil build
npm run lint      # cek kode dengan ESLint
```

## 🔬 Alur Penggunaan

1. **Login.** Pengguna masuk sebagai owner atau kasir dan diarahkan ke dasbor sesuai perannya.
2. **Input transaksi.** Kasir memilih sparepart dan jasa. Sistem menampilkan rekomendasi Market Basket untuk item pendamping.
3. **Pembayaran.**
   - Tunai: transaksi langsung disimpan dan stok berkurang.
   - QRIS / VA BCA: Midtrans membuat pembayaran, lalu webhook memperbarui status transaksi dan stok setelah pembayaran berhasil.
4. **Analisis anomali.** Setelah pembayaran QRIS terkonfirmasi, transaksi dikirim ke layanan AI. Hasilnya muncul di halaman Deteksi Anomali milik owner, lengkap dengan lencana jumlah transaksi yang belum ditinjau.
5. **Tinjauan owner.** Owner membaca penjelasan AI, lalu memutuskan transaksi sebagai valid atau terkonfirmasi anomali.

## 🔐 Keamanan

- Kata sandi disimpan sebagai hash bcrypt, bukan teks asli.
- Setiap endpoint dilindungi middleware JWT dan pembatasan peran (`owner` atau `kasir`).
- Perubahan data stok hanya bisa dilakukan owner.
- File `.env` sudah masuk `.gitignore`. Jangan pernah mengunggah kunci Midtrans, `JWT_SECRET`, atau kredensial database ke repository.

## ⚠️ Keterbatasan

- Fitur OCR, Market Basket, dan penjelasan anomali bergantung pada layanan AI eksternal. Jika URL layanan tidak diisi atau layanan tidak tersedia, fitur tersebut tidak berfungsi, sedangkan fitur kasir lainnya tetap berjalan.
- Daftar anomali di sisi frontend menyimpan sebagian status di `localStorage` untuk lencana notifikasi, sehingga lencana bisa berbeda antarperangkat.
- Halaman Register belum terhubung ke endpoint backend (hanya ada endpoint login).
- Belum ada pengujian otomatis (`npm test` belum dikonfigurasi).
- Metode pembayaran non-tunai yang tersedia saat ini terbatas pada QRIS dan VA BCA.

## 🛠️ Skrip Bantu Backend

Folder `backend/` memuat skrip pengecekan database yang dijalankan manual dengan `node <nama-file>`:

- `check-payment-schema.js`: memeriksa skema tabel pembayaran
- `check-payment-constraints.js`: memeriksa constraint pembayaran
- `check-payment-rules.js`: memeriksa aturan pembayaran
- `check-item-rules.js`: memeriksa aturan item transaksi
- `check-transaction-items.js`: memeriksa data item transaksi
