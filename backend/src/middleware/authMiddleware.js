
const jwt = require('jsonwebtoken');
const db = require('../config/db');

// Memeriksa token dan status pengguna
const authenticate = async (req, res, next) => {
  const authorization = req.headers.authorization;

  if (!authorization || !authorization.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Token autentikasi diperlukan'
    });
  }

  const token = authorization.split(' ')[1];

  let decoded;

  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256']
    });
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Token tidak valid atau sudah kedaluwarsa'
    });
  }

  try {
    const [users] = await db.execute(
      'SELECT id, name, username, whatsapp, role, status FROM users WHERE id = ?',
      [decoded.id]
    );

    if (users.length === 0 || users[0].status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Akun tidak aktif atau tidak ditemukan'
      });
    }

    req.user = users[0];

    next();
  } catch (error) {
    console.error('Authentication error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal memeriksa autentikasi'
    });
  }
};

// Membatasi akses berdasarkan role
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Anda tidak memiliki izin akses'
      });
    }

    next();
  };
};

module.exports = { authenticate, authorize };
