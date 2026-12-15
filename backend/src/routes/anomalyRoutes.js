const express = require('express');
const router = express.Router();

const {
  authenticate,
  authorize
} = require('../middleware/authMiddleware');

const {
  getAnomalies,
  requestAnalysis,
  reviewAnomaly
} = require('../controllers/anomalyController');

router.use(authenticate, authorize('owner'));

router.get('/', getAnomalies);
router.post('/:id/analysis', requestAnalysis);
router.patch('/:id/review', reviewAnomaly);

module.exports = router;