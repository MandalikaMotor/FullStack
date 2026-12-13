const express = require('express');

const {
  getCashiers,
  createCashier,
  updateCashier,
  updateCashierStatus,
  resetCashierPassword,
  deleteCashier
} = require('../controllers/userController');

const {
  authenticate,
  authorize
} = require('../middleware/authMiddleware');

const router = express.Router();

// Semua API pengelolaan akun hanya untuk Owner
router.use(authenticate, authorize('owner'));

// Menampilkan daftar akun kasir
router.get('/cashiers', getCashiers);

// Menambahkan akun kasir
router.post('/cashiers', createCashier);

// Mengedit profil kasir
router.put('/cashiers/:id', updateCashier);

// Menyetujui, menolak, aktif dan nonaktif
router.patch(
  '/cashiers/:id/status',
  updateCashierStatus
);

// Reset password kasir
router.patch(
  '/cashiers/:id/reset-password',
  resetCashierPassword
);

// Menghapus akses akun kasir
router.delete('/cashiers/:id', deleteCashier);

module.exports = router;