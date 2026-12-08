const express = require('express');
const router = express.Router();

const {
  createTransaction
} = require('../controllers/transactionController');

const {
  authenticate,
  authorize
} = require('../middleware/authMiddleware');

router.post(
  '/',
  authenticate,
  authorize('kasir'),
  createTransaction
);

module.exports = router;