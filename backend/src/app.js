
require('dotenv').config();

const express = require('express');
const cors = require('cors');

// Import routes pembayaran
const paymentRoutes = require('./routes/paymentRoutes');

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

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
});
