const express = require('express');
const router = express.Router();

const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');

const {
  getAnomalies,
  getAnomalyDetail,
  updateAnomalyStatus,
} = require('../controllers/anomalyController');

router.get(
  '/',
  authMiddleware,
  roleMiddleware('owner'),
  getAnomalies
);

router.post(
  '/ai/anomaly-detail',
  authMiddleware,
  roleMiddleware('owner'),
  getAnomalyDetail
);

router.patch(
  '/:id/status',
  authMiddleware,
  roleMiddleware('owner'),
  updateAnomalyStatus
);

module.exports = router;