const express = require('express');
const router = express.Router();

const {
  getSpareParts,
  createSparePart,
  updateSparePart,
  restockSparePart,
  deleteSparePart
} = require('../controllers/sparePartController');

const {
  authenticate,
  authorize
} = require('../middleware/authMiddleware');

router.get(
  '/',
  authenticate,
  authorize('owner', 'kasir'),
  getSpareParts
);

router.post(
  '/',
  authenticate,
  authorize('owner'),
  createSparePart
);

router.put(
  '/:id',
  authenticate,
  authorize('owner'),
  updateSparePart
);

router.patch(
  '/:id/restock',
  authenticate,
  authorize('owner'),
  restockSparePart
);

router.delete(
  '/:id',
  authenticate,
  authorize('owner'),
  deleteSparePart
);

module.exports = router;