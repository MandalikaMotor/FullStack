const express = require('express');
const router = express.Router();

const {
  getSpareparts,
  createSparepart,
  updateSparepart,
  restockSparepart,
  deleteSparepart,
  updateSparepartCategory
} = require('../controllers/sparePartController');

const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');

// Semua pengguna yang login boleh melihat sparepart
router.get(
  '/',
  authMiddleware,
  roleMiddleware('owner', 'kasir'),
  getSpareparts
);

// Perubahan data stok hanya boleh dilakukan owner
router.post(
  '/',
  authMiddleware,
  roleMiddleware('owner'),
  createSparepart
);

router.put(
  '/:id',
  authMiddleware,
  roleMiddleware('owner'),
  updateSparepart
);

router.patch(
  '/:id/restock',
  authMiddleware,
  roleMiddleware('owner'),
  restockSparepart
);

router.delete(
  '/:id',
  authMiddleware,
  roleMiddleware('owner'),
  deleteSparepart
);


// Ubah kategori seluruh sparepart
router.patch(
  '/category',
  authMiddleware,
  roleMiddleware('owner'),
  updateSparepartCategory
);
module.exports = router;

