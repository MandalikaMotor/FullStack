
const express = require('express');
const router = express.Router();

const {
  getCashiers,
  updateCashierStatus
} = require('../controllers/userController');

const {
  authenticate,
  authorize
} = require('../middleware/authMiddleware');

router.get(
  '/cashiers',
  authenticate,
  authorize('owner'),
  getCashiers
);

router.patch(
  '/cashiers/:id/status',
  authenticate,
  authorize('owner'),
  updateCashierStatus
);

module.exports = router;
