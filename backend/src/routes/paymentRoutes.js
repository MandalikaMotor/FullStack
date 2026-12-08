
const express = require('express');
const router = express.Router();

const {
  createPayment,
  getPaymentStatus,
  paymentNotification
} = require('../controllers/paymentController');

router.post('/create', createPayment);
router.get('/status/:orderId', getPaymentStatus);
router.post('/notification', paymentNotification);

module.exports = router;
