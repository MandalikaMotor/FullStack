const express = require('express');
const router = express.Router();

const {
  authenticate,
  authorize
} = require('../middleware/authMiddleware');

router.use(authenticate, authorize('owner'));

const notConnected = (req, res) => {
  return res.status(503).json({
    success: false,
    code: 'ANOMALY_NOT_CONNECTED',
    message: 'Layanan deteksi anomali belum terhubung'
  });
};

router.get('/', notConnected);
router.post('/:id/analysis', notConnected);
router.patch('/:id/review', notConnected);

module.exports = router;
