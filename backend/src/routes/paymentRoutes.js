const express = require('express');
const router = express.Router();

const {
  createPayment,
  getPaymentStatus
} = require('../controllers/paymentController');

router.post('/create', createPayment);
router.get('/status/:orderId', getPaymentStatus);

module.exports = router;