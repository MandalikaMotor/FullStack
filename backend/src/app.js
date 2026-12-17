require('dotenv').config();

const express = require('express');
const cors = require('cors');

// Import routes
const paymentRoutes = require('./routes/paymentRoutes');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const sparePartRoutes = require('./routes/sparePartRoutes');
const serviceRoutes = require('./routes/serviceRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const reportRoutes = require('./routes/reportRoutes');
const ocrRoutes = require('./routes/ocrRoutes');
const anomalyRoutes = require('./routes/anomalyRoutes');
const settingsRoutes = require('./routes/settingsRoutes');
const marketBasketRoutes = require('./routes/marketBasketRoutes');

const app = express();

app.use(cors());
app.use(express.json());

// Route utama
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Backend Mandalika Motor berjalan!'
  });
});

// Route pembayaran
app.use('/api/payments', paymentRoutes);

// Route authentication
app.use('/api/auth', authRoutes);

// Route manajemen pengguna
app.use('/api/users', userRoutes);

// Route manajemen spare part
app.use('/api/spare-parts', sparePartRoutes);

// Route katalog servis
app.use('/api/services', serviceRoutes);

// Route transaksi
app.use('/api/transactions', transactionRoutes);

// Route dashboard
app.use('/api/dashboard', dashboardRoutes);

// Route laporan keuangan
app.use('/api/reports', reportRoutes);

// Route OCR nota
app.use('/api/ocr', ocrRoutes);

// Route deteksi anomali
app.use('/api/anomalies', anomalyRoutes);

// Route AI Market Basket
app.use('/api/market-basket', marketBasketRoutes);

// Route pengaturan bengkel
app.use('/api/settings', settingsRoutes);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
});
