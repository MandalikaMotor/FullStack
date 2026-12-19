const express = require('express');
const router = express.Router();

const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');
const {
  createTransaction,
  getTransactions,
} = require('../controllers/transactionController');

router.get(
  '/',
  authMiddleware,
  roleMiddleware('owner', 'kasir'),
  getTransactions
);

router.post(
  '/',
  authMiddleware,
  roleMiddleware('owner', 'kasir'),
  createTransaction
);

module.exports = router;
