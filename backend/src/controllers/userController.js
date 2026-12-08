
const db = require('../config/db');

// Menampilkan daftar akun kasir
const getCashiers = async (req, res) => {
  try {
    const [users] = await db.execute(
    `SELECT id, name, username, whatsapp, role, status, created_at
       FROM users
       WHERE role = 'kasir'
       ORDER BY created_at DESC`
    );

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

// Menyetujui atau menolak akun kasir
const updateCashierStatus = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body;

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: 'ID pengguna tidak valid'
      });
    }

    if (!['active', 'rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status tidak valid'
      });
    }

    const [result] = await db.execute(
      `UPDATE users
       SET status = ?
       WHERE id = ?
       AND role = 'kasir'
       AND status = 'pending'`,
      [status, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Akun kasir pending tidak ditemukan'
      });
    }

    return res.status(200).json({
      success: true,
      message: status === 'active'
        ? 'Akun kasir berhasil disetujui'
        : 'Akun kasir berhasil ditolak'
    });

  } catch (error) {
    console.error('Update cashier error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui status akun'
    });
  }
};

module.exports = {
  getCashiers,
  updateCashierStatus
};
