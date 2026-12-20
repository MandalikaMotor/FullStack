const pool = require('../config/postgres');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const generatePassword = () => `MM-${crypto.randomBytes(5).toString('hex')}`;

const listKasir = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, name, username, status, last_login_at, created_at
      FROM app.users
      WHERE role = 'kasir' AND deleted_at IS NULL
      ORDER BY id DESC
    `);

    res.json({
      success: true,
      data: result.rows.map(user => ({
        id: user.id,
        nama: user.name,
        username: user.username,
        status: user.status === 'active' ? 'Aktif' : 'Nonaktif',
        terakhirLogin: user.last_login_at
          ? new Date(user.last_login_at).toLocaleString('id-ID')
          : 'Belum pernah login',
        transaksiHariIni: 0
      }))
    });
  } catch (error) {
    console.error('List kasir:', error.message);
    res.status(500).json({ success: false, message: 'Gagal mengambil akun kasir.' });
  }
};

const createKasir = async (req, res) => {
  try {
    const nama = String(req.body.nama || '').trim();
    const username = String(req.body.username || '').trim().toLowerCase();

    if (!nama || !username) {
      return res.status(400).json({ success: false, message: 'Nama dan username wajib diisi.' });
    }

    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      return res.status(400).json({ success: false, message: 'Username 3-30 karakter: huruf, angka, titik, garis bawah, atau strip.' });
    }

    const password = generatePassword();
    const passwordHash = await bcrypt.hash(password, 12);

    const result = await pool.query(`
      INSERT INTO app.users (name, username, password_hash, role, status)
      VALUES ($1, $2, $3, 'kasir', 'active')
      RETURNING id, name, username, status
    `, [nama, username, passwordHash]);

    res.status(201).json({
      success: true,
      message: 'Akun kasir berhasil dibuat.',
      data: result.rows[0],
      temporaryPassword: password
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ success: false, message: 'Username sudah digunakan.' });
    }
    console.error('Create kasir:', error.message);
    res.status(500).json({ success: false, message: 'Gagal membuat akun kasir.' });
  }
};

const updateKasir = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const nama = String(req.body.nama || '').trim();
    const username = String(req.body.username || '').trim().toLowerCase();
    const status = req.body.status === 'Aktif' || req.body.status === 'active'
      ? 'active'
      : req.body.status === 'Nonaktif' || req.body.status === 'inactive'
        ? 'inactive' : null;

    if (!Number.isInteger(id) || id <= 0 || !nama || !username || !status) {
      return res.status(400).json({ success: false, message: 'Data akun tidak valid.' });
    }

    const result = await pool.query(`
      UPDATE app.users
      SET name = $1, username = $2, status = $3,
          token_version = token_version + 1,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $4 AND role = 'kasir' AND deleted_at IS NULL
      RETURNING id, name, username, status
    `, [nama, username, status, id]);

    if (!result.rowCount) {
      return res.status(404).json({ success: false, message: 'Akun kasir tidak ditemukan.' });
    }

    res.json({ success: true, message: 'Akun berhasil diperbarui.', data: result.rows[0] });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ success: false, message: 'Username sudah digunakan.' });
    }
    console.error('Update kasir:', error.message);
    res.status(500).json({ success: false, message: 'Gagal memperbarui akun.' });
  }
};

const resetPassword = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'ID akun tidak valid.' });
    }

    const password = generatePassword();
    const passwordHash = await bcrypt.hash(password, 12);

    const result = await pool.query(`
      UPDATE app.users
      SET password_hash = $1,
          token_version = token_version + 1,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $2 AND role = 'kasir' AND deleted_at IS NULL
      RETURNING id
    `, [passwordHash, id]);

    if (!result.rowCount) {
      return res.status(404).json({ success: false, message: 'Akun kasir tidak ditemukan.' });
    }

    res.json({ success: true, message: 'Password berhasil direset.', temporaryPassword: password });
  } catch (error) {
    console.error('Reset password:', error.message);
    res.status(500).json({ success: false, message: 'Gagal mereset password.' });
  }
};

const deleteKasir = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'ID akun tidak valid.' });
    }

    const result = await pool.query(`
      UPDATE app.users
      SET deleted_at = CURRENT_TIMESTAMP,
          status = 'inactive',
          token_version = token_version + 1,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $1 AND role = 'kasir' AND deleted_at IS NULL
      RETURNING id
    `, [id]);

    if (!result.rowCount) {
      return res.status(404).json({ success: false, message: 'Akun kasir tidak ditemukan.' });
    }

    res.json({ success: true, message: 'Akun kasir berhasil dihapus.' });
  } catch (error) {
    console.error('Delete kasir:', error.message);
    res.status(500).json({ success: false, message: 'Gagal menghapus akun.' });
  }
};

module.exports = { listKasir, createKasir, updateKasir, resetPassword, deleteKasir };

