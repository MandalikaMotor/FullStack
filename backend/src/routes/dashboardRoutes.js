const express = require('express');
const router = express.Router();

const {
  getDashboard
} = require('../controllers/dashboardController');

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

module.exports = router;