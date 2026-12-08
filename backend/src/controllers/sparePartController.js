const db = require('../config/db');
const { randomUUID } = require('crypto');

// Validasi data suku cadang
const validData = (data) => {
  return (
    typeof data.nama === 'string' &&
    data.nama.trim().length > 0 &&
    data.nama.trim().length <= 150 &&
    typeof data.kategori === 'string' &&
    data.kategori.trim().length > 0 &&
    data.kategori.trim().length <= 100 &&
    Number.isSafeInteger(data.harga) &&
    data.harga >= 0 &&
    data.harga <= 9999999999999 &&
    Number.isSafeInteger(data.hargaBeli) &&
    data.hargaBeli >= 0 &&
    data.hargaBeli <= 9999999999999 &&
    Number.isInteger(data.stok) &&
    data.stok >= 0 &&
    data.stok <= 2147483647 &&
    Number.isInteger(data.minStok) &&
    data.minStok >= 0 &&
    data.minStok <= 2147483647
  );
};

const validId = (id) =>
  Number.isSafeInteger(id) &&
  id > 0 &&
  id <= 2147483647;

// Menampilkan daftar suku cadang
const getSpareParts = async (req, res) => {
  try {
    const purchaseField = req.user.role === 'owner'
      ? ', purchase_price AS hargaBeli'
      : '';

    const [rows] = await db.execute(
      `SELECT
        id,
        sku AS kode,
        name AS nama,
        category AS kategori,
        selling_price AS harga,
        stock AS stok,
        reserved_stock AS stokReservasi,
        (stock - reserved_stock) AS stokTersedia,
        minimum_stock AS minStok
        ${purchaseField}
      FROM spare_parts
      WHERE is_active = TRUE
      ORDER BY name ASC`
    );

    const data = rows.map((item) => ({
      ...item,
      harga: Number(item.harga),
      ...(item.hargaBeli !== undefined
        ? { hargaBeli: Number(item.hargaBeli) }
        : {})
    }));

    return res.json({
      success: true,
      data
    });

  } catch (error) {
    console.error('Get spare parts error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal mendapatkan daftar suku cadang'
    });
  }
};

// Menambah suku cadang
const createSparePart = async (req, res) => {
  const data = req.body || {};

  if (!validData(data)) {
    return res.status(400).json({
      success: false,
      message: 'Data suku cadang tidak valid'
    });
  }

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const kode = `SP-${randomUUID()}`;

    const [result] = await connection.execute(
      `INSERT INTO spare_parts
      (sku, name, category, purchase_price,
       selling_price, stock, reserved_stock,
       minimum_stock)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
      [
        kode,
        data.nama.trim(),
        data.kategori.trim(),
        data.hargaBeli,
        data.harga,
        data.stok,
        data.minStok
      ]
    );

    if (data.stok > 0) {
      await connection.execute(
        `INSERT INTO stock_movements
        (spare_part_id, user_id, movement_type,
         quantity, notes)
        VALUES (?, ?, 'in', ?, ?)`,
        [
          result.insertId,
          req.user.id,
          data.stok,
          'Stok awal'
        ]
      );
    }

    await connection.commit();

    return res.status(201).json({
      success: true,
      message: 'Suku cadang berhasil ditambahkan',
      data: {
        id: result.insertId,
        kode
      }
    });

  } catch (error) {
    if (connection) await connection.rollback();

    console.error('Create spare part error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal menambahkan suku cadang'
    });

  } finally {
    if (connection) connection.release();
  }
};

// Mengedit suku cadang
const updateSparePart = async (req, res) => {
  const id = Number(req.params.id);
  const data = req.body || {};

  if (
    !validId(id) ||
    !validData(data) ||
    !Number.isInteger(data.stokSebelumnya)
  ) {
    return res.status(400).json({
      success: false,
      message: 'Data suku cadang tidak valid'
    });
  }

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [rows] = await connection.execute(
      `SELECT stock, reserved_stock
       FROM spare_parts
       WHERE id = ? AND is_active = TRUE
       FOR UPDATE`,
      [id]
    );

    if (rows.length === 0) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: 'Suku cadang tidak ditemukan'
      });
    }

    const oldStock = rows[0].stock;
    const reservedStock = rows[0].reserved_stock;

    if (oldStock !== data.stokSebelumnya) {
      await connection.rollback();

      return res.status(409).json({
        success: false,
        message: 'Stok sudah berubah. Muat ulang data terlebih dahulu'
      });
    }

    if (data.stok < reservedStock) {
      await connection.rollback();

      return res.status(409).json({
        success: false,
        message: 'Stok tidak boleh lebih kecil dari stok reservasi'
      });
    }

    const difference = data.stok - oldStock;

    await connection.execute(
      `UPDATE spare_parts
       SET name = ?, category = ?,
           purchase_price = ?, selling_price = ?,
           stock = ?, minimum_stock = ?
       WHERE id = ?`,
      [
        data.nama.trim(),
        data.kategori.trim(),
        data.hargaBeli,
        data.harga,
        data.stok,
        data.minStok,
        id
      ]
    );

    if (difference !== 0) {
      await connection.execute(
        `INSERT INTO stock_movements
        (spare_part_id, user_id, movement_type,
         quantity, notes)
        VALUES (?, ?, ?, ?, ?)`,
        [
          id,
          req.user.id,
          difference > 0 ? 'in' : 'out',
          Math.abs(difference),
          'Penyesuaian stok'
        ]
      );
    }

    await connection.commit();

    return res.json({
      success: true,
      message: 'Suku cadang berhasil diperbarui'
    });

  } catch (error) {
    if (connection) await connection.rollback();

    console.error('Update spare part error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui suku cadang'
    });

  } finally {
    if (connection) connection.release();
  }
};

// Menambah stok suku cadang
const restockSparePart = async (req, res) => {
  const id = Number(req.params.id);
  const { quantity, notes } = req.body || {};

  if (
    !validId(id) ||
    !Number.isInteger(quantity) ||
    quantity <= 0 ||
    quantity > 2147483647 ||
    (notes !== undefined &&
      (typeof notes !== 'string' || notes.length > 1000))
  ) {
    return res.status(400).json({
      success: false,
      message: 'Jumlah restok tidak valid'
    });
  }

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [rows] = await connection.execute(
      `SELECT stock, reserved_stock
       FROM spare_parts
       WHERE id = ? AND is_active = TRUE
       FOR UPDATE`,
      [id]
    );

    if (rows.length === 0) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: 'Suku cadang tidak ditemukan'
      });
    }

    const newStock = rows[0].stock + quantity;
    const reservedStock = rows[0].reserved_stock;

    if (newStock > 2147483647) {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: 'Jumlah stok melebihi batas'
      });
    }

    await connection.execute(
      `UPDATE spare_parts
       SET stock = ?
       WHERE id = ?`,
      [newStock, id]
    );

    await connection.execute(
      `INSERT INTO stock_movements
      (spare_part_id, user_id, movement_type,
       quantity, notes)
      VALUES (?, ?, 'in', ?, ?)`,
      [
        id,
        req.user.id,
        quantity,
        notes || 'Restok suku cadang'
      ]
    );

    await connection.commit();

    return res.json({
      success: true,
      message: 'Restok berhasil',
      stok: newStock,
      stokReservasi: reservedStock,
      stokTersedia: newStock - reservedStock
    });

  } catch (error) {
    if (connection) await connection.rollback();

    console.error('Restock error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal melakukan restok'
    });

  } finally {
    if (connection) connection.release();
  }
};

// Menonaktifkan suku cadang
const deleteSparePart = async (req, res) => {
  const id = Number(req.params.id);

  if (!validId(id)) {
    return res.status(400).json({
      success: false,
      message: 'ID tidak valid'
    });
  }

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [rows] = await connection.execute(
      `SELECT reserved_stock
       FROM spare_parts
       WHERE id = ? AND is_active = TRUE
       FOR UPDATE`,
      [id]
    );

    if (rows.length === 0) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: 'Suku cadang tidak ditemukan'
      });
    }

    if (rows[0].reserved_stock > 0) {
      await connection.rollback();

      return res.status(409).json({
        success: false,
        message: 'Suku cadang masih memiliki reservasi aktif'
      });
    }

    await connection.execute(
      `UPDATE spare_parts
       SET is_active = FALSE
       WHERE id = ? AND is_active = TRUE
       AND reserved_stock = 0`,
      [id]
    );

    await connection.commit();

    return res.json({
      success: true,
      message: 'Suku cadang berhasil dinonaktifkan'
    });

  } catch (error) {
    if (connection) await connection.rollback();

    console.error('Delete spare part error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal menonaktifkan suku cadang'
    });

  } finally {
    if (connection) connection.release();
  }
};

module.exports = {
  getSpareParts,
  createSparePart,
  updateSparePart,
  restockSparePart,
  deleteSparePart
};