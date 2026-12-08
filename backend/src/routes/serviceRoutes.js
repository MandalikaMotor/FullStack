const express = require('express');
const router = express.Router();

const {
  getServices,
  createService,
  updateService,
  deleteService
} = require('../controllers/serviceController');

const {
  authenticate,
  authorize
} = require('../middleware/authMiddleware');

// Owner dan Kasir dapat melihat layanan servis
router.get(
  '/',
  authenticate,
  authorize('owner', 'kasir'),
  getServices
);

// Owner dapat menambah layanan servis
router.post(
  '/',
  authenticate,
  authorize('owner'),
  createService
);

// Owner dapat mengedit layanan servis
router.put(
  '/:id',
  authenticate,
  authorize('owner'),
  updateService
);

// Owner dapat menonaktifkan layanan servis
router.delete(
  '/:id',
  authenticate,
  authorize('owner'),
  deleteService
);

module.exports = router;