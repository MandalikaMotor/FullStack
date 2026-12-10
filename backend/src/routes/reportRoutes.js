const express = require('express');
const router = express.Router();

const {
  getFinancialReport
} = require('../controllers/reportController');

const {
  authenticate,
  authorize
} = require('../middleware/authMiddleware');

// Laporan keuangan owner dan kasir
router.get(
  '/',
  authenticate,
  authorize('owner', 'kasir'),
  getFinancialReport
);

module.exports = router;