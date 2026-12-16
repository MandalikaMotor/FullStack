const express = require('express');

const {
  getWorkshopSettings,
  updateWorkshopSettings
} = require('../controllers/settingsController');

const {
  authenticate,
  authorize
} = require('../middleware/authMiddleware');

const router = express.Router();

// Pengaturan hanya dapat diakses oleh Owner
router.use(authenticate, authorize('owner'));

// Mengambil profil bengkel
router.get('/workshop', getWorkshopSettings);

// Memperbarui profil bengkel
router.put('/workshop', updateWorkshopSettings);

module.exports = router;