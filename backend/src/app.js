require('dotenv').config();

const express = require('express');
const cors = require('cors');

const app = express();

const authRoutes = require('./routes/authRoutes');
const kasirRoutes = require('./routes/kasirRoutes');
const sparePartRoutes = require('./routes/sparePartRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const ocrRoutes = require('./routes/ocrRoutes');
const marketBasketRoutes = require('./routes/marketBasketRoutes');
const anomalyRoutes = require('./routes/anomalyRoutes');

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Backend Mandalika Motor V2 berjalan!'
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/kasir', kasirRoutes);
app.use('/api/spare-parts', sparePartRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/ocr', ocrRoutes);
app.use('/api/ai/market-basket', marketBasketRoutes);
app.use('/api/anomalies', anomalyRoutes);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
});



