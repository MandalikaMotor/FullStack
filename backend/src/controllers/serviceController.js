const db = require('../config/postgres');

// Validasi data layanan servis
const validData = (data) => {
  return (
    typeof data.nama === 'string' &&
    data.nama.trim().length > 0 &&
    data.nama.trim().length <= 150 &&
    Number.isSafeInteger(data.harga) &&
    data.harga >= 0 &&
    data.harga <= 9999999999999 &&
    (
      data.deskripsi === undefined ||
      data.deskripsi === null ||
      (
        typeof data.deskripsi === 'string' &&
        data.deskripsi.length <= 2000
      )
    )
  );
};

const validId = (id) =>
  Number.isSafeInteger(id) && id > 0;

// Menampilkan daftar layanan servis
const getServices = async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT
        id,
        name AS nama,
        description AS deskripsi,
        price AS harga
      FROM app.services
      WHERE is_active = TRUE
      ORDER BY name ASC`
    );

    const data = rows.map((item) => ({
      ...item,
      harga: Number(item.harga)
    }));

    return res.json({
      success: true,
      data
    });

  } catch (error) {
    console.error('Get services error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal mendapatkan daftar layanan servis'
    });
  }
};

// Menambah layanan servis
const createService = async (req, res) => {
  const data = req.body || {};

  if (!validData(data)) {
    return res.status(400).json({
      success: false,
      message: 'Data layanan servis tidak valid'
    });
  }

  try {
    const result = await db.query(
      `INSERT INTO app.services
      (name, description, price)
      VALUES ($1, $2, $3)
      RETURNING id`,
      [
        data.nama.trim(),
        data.deskripsi?.trim() || null,
        data.harga
      ]
    );

    return res.status(201).json({
      success: true,
      message: 'Layanan servis berhasil ditambahkan',
      data: {
        id: result.rows[0].id
      }
    });

  } catch (error) {
    console.error('Create service error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal menambahkan layanan servis'
    });
  }
};

// Mengedit layanan servis
const updateService = async (req, res) => {
  const id = Number(req.params.id);
  const data = req.body || {};

  if (!validId(id) || !validData(data)) {
    return res.status(400).json({
      success: false,
      message: 'Data layanan servis tidak valid'
    });
  }

  try {
    const result = await db.query(
      `UPDATE app.services
       SET name = $1, description = $2, price = $3
       WHERE id = $4 AND is_active = TRUE`,
      [
        data.nama.trim(),
        data.deskripsi?.trim() || null,
        data.harga,
        id
      ]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Layanan servis tidak ditemukan'
      });
    }

    return res.json({
      success: true,
      message: 'Layanan servis berhasil diperbarui'
    });

  } catch (error) {
    console.error('Update service error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui layanan servis'
    });
  }
};

// Menonaktifkan layanan servis
const deleteService = async (req, res) => {
  const id = Number(req.params.id);

  if (!validId(id)) {
    return res.status(400).json({
      success: false,
      message: 'ID layanan tidak valid'
    });
  }

  try {
    const result = await db.query(
      `UPDATE app.services
       SET is_active = FALSE
       WHERE id = $1 AND is_active = TRUE`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Layanan servis tidak ditemukan'
      });
    }

    return res.json({
      success: true,
      message: 'Layanan servis berhasil dinonaktifkan'
    });

  } catch (error) {
    console.error('Delete service error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal menonaktifkan layanan servis'
    });
  }
};

module.exports = {
  getServices,
  createService,
  updateService,
  deleteService
};