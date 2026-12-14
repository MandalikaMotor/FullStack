const db = require('../config/postgres');
const bcrypt = require('bcryptjs');
const { randomBytes } = require('crypto');

const validId = (id) =>
  Number.isSafeInteger(id) && id > 0;

const validUsername = (username) =>
  typeof username === 'string' &&
  /^[a-z0-9._]{3,50}$/.test(username);

const generatePassword = () =>
  `MM-${randomBytes(12).toString('hex')}!`;

// Menampilkan daftar akun kasir
const getCashiers = async (req, res) => {
  try {
    const { rows: users } = await db.query(`
      SELECT
        u.id,
        u.name,
        u.username,
        u.whatsapp,
        u.role,
        u.status,
        u.created_at,
        u.last_login_at,
        (
          SELECT COUNT(*)::INTEGER
          FROM app.transactions t
          WHERE t.cashier_id = u.id
          AND t.payment_status = 'paid'
          AND t.paid_at >= (
            DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta')
            AT TIME ZONE 'Asia/Jakarta'
          )
          AND t.paid_at < (
            (
              DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta')
              + INTERVAL '1 day'
            ) AT TIME ZONE 'Asia/Jakarta'
          )
        ) AS transactions_today
      FROM app.users u
      WHERE u.role = 'kasir'
      AND u.deleted_at IS NULL
      ORDER BY u.created_at DESC
    `);

    return res.status(200).json({
      success: true,
      data: users
    });

  } catch (error) {
    console.error('Get cashiers error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal mendapatkan daftar kasir'
    });
  }
};

// Owner menambahkan akun kasir langsung
const createCashier = async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();

    const username = String(req.body.username || '')
      .trim()
      .toLowerCase();

    if (!name || name.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Nama kasir tidak valid'
      });
    }

    if (!validUsername(username)) {
      return res.status(400).json({
        success: false,
        message: 'Username tidak valid'
      });
    }

    const temporaryPassword = generatePassword();

    const passwordHash = await bcrypt.hash(
      temporaryPassword,
      12
    );

    const result = await db.query(
      `INSERT INTO app.users
       (name, username, password_hash, role, status)
       VALUES ($1, $2, $3, 'kasir', 'active')
       RETURNING id`,
      [name, username, passwordHash]
    );

    res.set('Cache-Control', 'no-store');

    return res.status(201).json({
      success: true,
      message: 'Akun kasir berhasil dibuat',
      data: {
        id: result.rows[0].id,
        name,
        username,
        status: 'active',
        temporaryPassword
      }
    });

  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Username sudah digunakan'
      });
    }

    console.error('Create cashier error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal membuat akun kasir'
    });
  }
};

// Mengedit profil kasir
const updateCashier = async (req, res) => {
  try {
    const id = Number(req.params.id);

    const name = String(req.body.name || '').trim();

    const username = String(req.body.username || '')
      .trim()
      .toLowerCase();

    if (!validId(id)) {
      return res.status(400).json({
        success: false,
        message: 'ID pengguna tidak valid'
      });
    }

    if (!name || name.length > 100 ||
        !validUsername(username)) {
      return res.status(400).json({
        success: false,
        message: 'Nama atau username tidak valid'
      });
    }

    const result = await db.query(
      `UPDATE app.users
       SET name = $1, username = $2
       WHERE id = $3
       AND role = 'kasir'
       AND deleted_at IS NULL`,
      [name, username, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Akun kasir tidak ditemukan'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Profil kasir berhasil diperbarui'
    });

  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Username sudah digunakan'
      });
    }

    console.error('Update cashier error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui profil kasir'
    });
  }
};

// Menyetujui, menolak, mengaktifkan,
// atau menonaktifkan akun kasir
const updateCashierStatus = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body;

    if (!validId(id)) {
      return res.status(400).json({
        success: false,
        message: 'ID pengguna tidak valid'
      });
    }

    const allowedPrevious = {
      active: ['pending', 'inactive'],
      rejected: ['pending'],
      inactive: ['active']
    };

    if (!['active', 'rejected', 'inactive'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status tidak valid'
      });
    }

    const previousStatuses = allowedPrevious[status];

    const result = await db.query(
      `UPDATE app.users
       SET status = $1,
           token_version = token_version + 1
       WHERE id = $2
       AND role = 'kasir'
       AND deleted_at IS NULL
       AND status = ANY($3::VARCHAR[])`,
      [status, id, previousStatuses]
    );

    if (result.rowCount === 0) {
      return res.status(409).json({
        success: false,
        message: 'Akun tidak ditemukan atau perubahan status tidak diizinkan'
      });
    }

    const messages = {
      active: 'Akun kasir berhasil diaktifkan',
      rejected: 'Akun kasir berhasil ditolak',
      inactive: 'Akun kasir berhasil dinonaktifkan'
    };

    return res.status(200).json({
      success: true,
      message: messages[status]
    });

  } catch (error) {
    console.error('Update status error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui status akun'
    });
  }
};

// Reset password kasir oleh Owner
const resetCashierPassword = async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!validId(id)) {
      return res.status(400).json({
        success: false,
        message: 'ID pengguna tidak valid'
      });
    }

    const temporaryPassword = generatePassword();

    const passwordHash = await bcrypt.hash(
      temporaryPassword,
      12
    );

    const result = await db.query(
      `UPDATE app.users
       SET password_hash = $1,
           token_version = token_version + 1
       WHERE id = $2
       AND role = 'kasir'
       AND deleted_at IS NULL
       AND status IN ('active', 'inactive')`,
      [passwordHash, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Akun kasir tidak tersedia untuk reset password'
      });
    }

    res.set('Cache-Control', 'no-store');

    return res.status(200).json({
      success: true,
      message: 'Password kasir berhasil direset',
      data: {
        temporaryPassword
      }
    });

  } catch (error) {
    console.error('Reset password error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal mereset password kasir'
    });
  }
};

// Menghapus akses akun tanpa menghapus
// riwayat transaksi kasir
const deleteCashier = async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!validId(id)) {
      return res.status(400).json({
        success: false,
        message: 'ID pengguna tidak valid'
      });
    }

    const result = await db.query(
      `UPDATE app.users
       SET deleted_at = NOW(),
           status = 'inactive',
           token_version = token_version + 1
       WHERE id = $1
       AND role = 'kasir'
       AND deleted_at IS NULL`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Akun kasir tidak ditemukan'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Akun kasir berhasil dihapus'
    });

  } catch (error) {
    console.error('Delete cashier error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal menghapus akun kasir'
    });
  }
};

module.exports = {
  getCashiers,
  createCashier,
  updateCashier,
  updateCashierStatus,
  resetCashierPassword,
  deleteCashier
};