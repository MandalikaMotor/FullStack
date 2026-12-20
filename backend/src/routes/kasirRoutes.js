const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const {
  listKasir,
  createKasir,
  updateKasir,
  resetPassword,
  deleteKasir
} = require('../controllers/kasirController');

const ownerOnly = (req, res, next) => {
  if (req.user?.role !== 'owner') {
    return res.status(403).json({ success: false, message: 'Akses khusus Owner.' });
  }
  next();
};

router.use(authMiddleware, ownerOnly);
router.get('/', listKasir);
router.post('/', createKasir);
router.put('/:id', updateKasir);
router.patch('/:id/reset-password', resetPassword);
router.delete('/:id', deleteKasir);

module.exports = router;
