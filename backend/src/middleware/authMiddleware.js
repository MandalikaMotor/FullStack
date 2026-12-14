const jwt = require('jsonwebtoken');
const db = require('../config/postgres');

// Memeriksa token dan status akun pengguna
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Token autentikasi diperlukan'
      });
    }

    const token = authHeader.split(' ')[1];

    let decoded;

    try {
      decoded = jwt.verify(
        token,
        process.env.JWT_SECRET,
        {
          algorithms: ['HS256']
        }
      );
    } catch (error) {
      return res.status(401).json({
        success: false,
        message: 'Token tidak valid atau sudah kedaluwarsa'
      });
    }

    if (
      !Number.isSafeInteger(decoded.id) ||
      decoded.id <= 0 ||
      !Number.isSafeInteger(decoded.token_version) ||
      decoded.token_version < 0
    ) {
      return res.status(401).json({
        success: false,
        message: 'Sesi tidak valid. Silakan login kembali'
      });
    }

    const { rows: users } = await db.query(
      `SELECT
        id,
        name,
        username,
        whatsapp,
        role,
        status,
        token_version
       FROM app.users
       WHERE id = $1
       AND deleted_at IS NULL`,
      [decoded.id]
    );

    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Akun tidak ditemukan'
      });
    }

    const user = users[0];

    if (user.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Akun tidak aktif'
      });
    }

    // Memastikan sesi belum dibatalkan oleh Owner
    if (
      decoded.token_version !== user.token_version ||
      decoded.role !== user.role
    ) {
      return res.status(401).json({
        success: false,
        message: 'Sesi telah berakhir. Silakan login kembali'
      });
    }

    req.user = {
      id: user.id,
      name: user.name,
      username: user.username,
      whatsapp: user.whatsapp,
      role: user.role,
      status: user.status
    };

    next();

  } catch (error) {
    console.error('Authentication error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan autentikasi'
    });
  }
};

// Membatasi akses berdasarkan role pengguna
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Autentikasi diperlukan'
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Anda tidak memiliki hak akses'
      });
    }

    next();
  };
};

module.exports = {
  authenticate,
  authorize
};