const express = require('express');
const multer = require('multer');

const { scanNota } = require('../controllers/ocrController');

const {
  authenticate,
  authorize,
} = require('../middleware/authMiddleware');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
    fields: 0,
    parts: 1,
  },

  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      return cb(
        new Error('Format foto harus JPG, PNG, atau WEBP')
      );
    }

    cb(null, true);
  },
});

const uploadNota = (req, res, next) => {
  upload.single('image')(req, res, (error) => {
    if (error) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          success: false,
          message: 'Ukuran foto maksimal 5 MB',
        });
      }

      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    next();
  });
};

router.post(
  '/scan',
  authenticate,
  authorize('kasir'),
  uploadNota,
  scanNota
);

module.exports = router;