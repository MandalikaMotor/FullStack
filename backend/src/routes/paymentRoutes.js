const express = require('express');
const router = express.Router();

const {
  createPayment,
  getPaymentStatus,
  paymentNotification
} = require('../controllers/paymentController');

const {
  authenticate,
  authorize
} = require('../middleware/authMiddleware');

// Endpoint pembayaran lama dinonaktifkan
router.post(
  '/create',
  authenticate,
  authorize('kasir'),
  createPayment
);

// Cek status pembayaran
router.get(
  '/status/:orderId',
  authenticate,
  authorize('owner', 'kasir'),
  getPaymentStatus
);

// Notifikasi langsung dari Midtrans
router.post(
  '/notification',
  paymentNotification
);

module.exports = router;