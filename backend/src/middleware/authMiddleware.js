const jwt = require('jsonwebtoken');
const pool = require('../config/postgres');

const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Token autentikasi tidak ditemukan.'
      });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const result = await pool.query(
      `SELECT id, role, status
       FROM app.users
       WHERE id = $1 AND deleted_at IS NULL`,
      [decoded.id]
    );

    if (!result.rowCount || result.rows[0].status !== 'active') {
      return res.status(401).json({
        success: false,
        message: 'Akun tidak aktif atau sudah tidak tersedia. Silakan login kembali.'
      });
    }

    req.user = {
      ...decoded,
      role: result.rows[0].role
    };

    next();
  } catch (error) {
    console.error('Auth middleware:', error.message);
    return res.status(401).json({
      success: false,
      message: 'Token tidak valid atau sudah kedaluwarsa.'
    });
  }
};

module.exports = authMiddleware;
