const express = require('express');
const router = express.Router();

const {
  getDashboard
} = require('../controllers/dashboardController');

const {
  getDashboardAnalytics
} = require('../controllers/dashboardAnalyticsController');

const {
  authenticate,
  authorize
} = require('../middleware/authMiddleware');

// Dashboard owner dan kasir
router.get(
  '/',
  authenticate,
  authorize('owner', 'kasir'),
  getDashboard
);

// Analitik khusus owner
router.get(
  '/analytics',
  authenticate,
  authorize('owner'),
  getDashboardAnalytics
);

module.exports = router;