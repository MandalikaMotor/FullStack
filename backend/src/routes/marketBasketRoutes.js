
const express = require('express');
const router = express.Router();

const {
  authenticate,
  authorize
} = require('../middleware/authMiddleware');

const {
  checkHealth,
  getRecommendations,
  getRules,
  explainRules
} = require('../controllers/marketBasketController');

// Mengecek kesehatan AI Market Basket
router.get(
  '/health',
  authenticate,
  authorize('owner', 'kasir'),
  checkHealth
);

// Rekomendasi produk untuk Owner dan Kasir
router.post(
  '/recommend',
  authenticate,
  authorize('owner', 'kasir'),
  getRecommendations
);

// Melihat aturan asosiasi khusus Owner
router.get(
  '/rules',
  authenticate,
  authorize('owner'),
  getRules
);

// Penjelasan aturan asosiasi khusus Owner
router.post(
  '/explain-rules',
  authenticate,
  authorize('owner'),
  explainRules
);

module.exports = router;
