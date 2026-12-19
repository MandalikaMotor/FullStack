const express = require('express');
const multer = require('multer');
const router = express.Router();

const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');
const { processOcrNota } = require('../controllers/ocrController');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (allowed.includes(file.mimetype)) return cb(null, true);
    cb(new Error('Format file tidak didukung.'));
  }
});

router.post(
  '/nota',
  authMiddleware,
  roleMiddleware('owner', 'kasir'),
  upload.single('file'),
  processOcrNota
);

module.exports = router;
