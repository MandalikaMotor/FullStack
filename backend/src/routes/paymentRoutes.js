const express = require('express');
const router = express.Router();

const authMiddleware = require('../middleware/authMiddleware');

const {
  createPayment,
  handlePaymentNotification,
  getPaymentStatus,
} = require('../controllers/paymentController');

router.post('/create', authMiddleware, createPayment);
router.post('/notification', handlePaymentNotification);
router.get('/:order_id/status', authMiddleware, getPaymentStatus);

module.exports = router;
