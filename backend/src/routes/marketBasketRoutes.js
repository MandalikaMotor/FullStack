const express = require('express');
const router = express.Router();

const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');
const { getRecommendations } = require('../controllers/marketBasketController');

router.post(
  '/recommend',
  authMiddleware,
  roleMiddleware('owner', 'kasir'),
  getRecommendations
);

module.exports = router;
