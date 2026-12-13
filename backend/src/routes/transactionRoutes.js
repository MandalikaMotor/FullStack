const express = require('express');
const router = express.Router();

const {
  createTransaction
} = require('../controllers/transactionController');

const {
  getTransactionHistory,
  getTransactionDetail
} = require('../controllers/transactionHistoryController');

const {
  importOcrTransaction
} = require('../controllers/ocrTransactionController');

const {
  authenticate,
  authorize
} = require('../middleware/authMiddleware');

// Membuat transaksi kasir
router.post(
  '/',
  authenticate,
  authorize('kasir'),
  createTransaction
);

// Menyimpan transaksi hasil OCR
router.post(
  '/import-ocr',
  authenticate,
  authorize('kasir'),
  importOcrTransaction
);

// Menampilkan riwayat transaksi
router.get(
  '/',
  authenticate,
  authorize('owner', 'kasir'),
  getTransactionHistory
);

// Menampilkan detail transaksi
router.get(
  '/:id',
  authenticate,
  authorize('owner', 'kasir'),
  getTransactionDetail
);

module.exports = router;