const db = require('../config/postgres');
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

// Rollback transaksi dengan aman
const rollbackTransaction = async (connection) => {
  if (!connection) return;

  try {
    await connection.query('ROLLBACK');
  } catch (error) {
    console.error('Rollback error:', error.message);
    connection.release(true);
    return false;
  }

  return true;
};

// Menampilkan daftar suku cadang
const getSpareParts = async (req, res) => {
  try {
    const purchaseField = req.user.role === 'owner'
      ? ', purchase_price AS "hargaBeli"'
      : '';

    const { rows } = await db.query(
      `SELECT
        id,
        sku AS kode,
        name AS nama,
        category AS kategori,
        selling_price AS harga,
        stock AS stok,
        reserved_stock AS "stokReservasi",
        (stock - reserved_stock) AS "stokTersedia",
        minimum_stock AS "minStok"
        ${purchaseField}
      FROM app.spare_parts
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
    connection = await db.connect();
    await connection.query('BEGIN');

    const kode = `SP-${randomUUID()}`;

    const result = await connection.query(
      `INSERT INTO app.spare_parts
      (sku, name, category, purchase_price,
       selling_price, stock, reserved_stock,
       minimum_stock)
      VALUES ($1, $2, $3, $4, $5, $6, 0, $7)
      RETURNING id`,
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

    const sparePartId = result.rows[0].id;

    if (data.stok > 0) {
      await connection.query(
        `INSERT INTO app.stock_movements
        (spare_part_id, user_id, movement_type,
         quantity, notes)
        VALUES ($1, $2, 'in', $3, $4)`,
        [
          sparePartId,
          req.user.id,
          data.stok,
          'Stok awal'
        ]
      );
    }

    await connection.query('COMMIT');

    return res.status(201).json({
      success: true,
      message: 'Suku cadang berhasil ditambahkan',
      data: {
        id: sparePartId,
        kode
      }
    });

  } catch (error) {
    if (connection) {
      const rolledBack = await rollbackTransaction(connection);
      if (!rolledBack) connection = null;
    }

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
    connection = await db.connect();
    await connection.query('BEGIN');

    const { rows } = await connection.query(
      `SELECT stock, reserved_stock
       FROM app.spare_parts
       WHERE id = $1 AND is_active = TRUE
       FOR UPDATE`,
      [id]
    );

    if (rows.length === 0) {
      await connection.query('ROLLBACK');

      return res.status(404).json({
        success: false,
        message: 'Suku cadang tidak ditemukan'
      });
    }

    const oldStock = rows[0].stock;
    const reservedStock = rows[0].reserved_stock;

    if (oldStock !== data.stokSebelumnya) {
      await connection.query('ROLLBACK');

      return res.status(409).json({
        success: false,
        message: 'Stok sudah berubah. Muat ulang data terlebih dahulu'
      });
    }

    if (data.stok < reservedStock) {
      await connection.query('ROLLBACK');

      return res.status(409).json({
        success: false,
        message: 'Stok tidak boleh lebih kecil dari stok reservasi'
      });
    }

    const difference = data.stok - oldStock;

    await connection.query(
      `UPDATE app.spare_parts
       SET name = $1, category = $2,
           purchase_price = $3, selling_price = $4,
           stock = $5, minimum_stock = $6
       WHERE id = $7`,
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
      await connection.query(
        `INSERT INTO app.stock_movements
        (spare_part_id, user_id, movement_type,
         quantity, notes)
        VALUES ($1, $2, $3, $4, $5)`,
        [
          id,
          req.user.id,
          difference > 0 ? 'in' : 'out',
          Math.abs(difference),
          'Penyesuaian stok'
        ]
      );
    }

    await connection.query('COMMIT');

    return res.json({
      success: true,
      message: 'Suku cadang berhasil diperbarui'
    });

  } catch (error) {
    if (connection) {
      const rolledBack = await rollbackTransaction(connection);
      if (!rolledBack) connection = null;
    }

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
    connection = await db.connect();
    await connection.query('BEGIN');

    const { rows } = await connection.query(
      `SELECT stock, reserved_stock
       FROM app.spare_parts
       WHERE id = $1 AND is_active = TRUE
       FOR UPDATE`,
      [id]
    );

    if (rows.length === 0) {
      await connection.query('ROLLBACK');

      return res.status(404).json({
        success: false,
        message: 'Suku cadang tidak ditemukan'
      });
    }

    const newStock = rows[0].stock + quantity;
    const reservedStock = rows[0].reserved_stock;

    if (newStock > 2147483647) {
      await connection.query('ROLLBACK');

      return res.status(400).json({
        success: false,
        message: 'Jumlah stok melebihi batas'
      });
    }

    await connection.query(
      `UPDATE app.spare_parts
       SET stock = $1
       WHERE id = $2`,
      [newStock, id]
    );

    await connection.query(
      `INSERT INTO app.stock_movements
      (spare_part_id, user_id, movement_type,
       quantity, notes)
      VALUES ($1, $2, 'in', $3, $4)`,
      [
        id,
        req.user.id,
        quantity,
        notes || 'Restok suku cadang'
      ]
    );

    await connection.query('COMMIT');

    return res.json({
      success: true,
      message: 'Restok berhasil',
      stok: newStock,
      stokReservasi: reservedStock,
      stokTersedia: newStock - reservedStock
    });

  } catch (error) {
    if (connection) {
      const rolledBack = await rollbackTransaction(connection);
      if (!rolledBack) connection = null;
    }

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
    connection = await db.connect();
    await connection.query('BEGIN');

    const { rows } = await connection.query(
      `SELECT reserved_stock
       FROM app.spare_parts
       WHERE id = $1 AND is_active = TRUE
       FOR UPDATE`,
      [id]
    );

    if (rows.length === 0) {
      await connection.query('ROLLBACK');

      return res.status(404).json({
        success: false,
        message: 'Suku cadang tidak ditemukan'
      });
    }

    if (rows[0].reserved_stock > 0) {
      await connection.query('ROLLBACK');

      return res.status(409).json({
        success: false,
        message: 'Suku cadang masih memiliki reservasi aktif'
      });
    }

    await connection.query(
      `UPDATE app.spare_parts
       SET is_active = FALSE
       WHERE id = $1 AND is_active = TRUE
       AND reserved_stock = 0`,
      [id]
    );

    await connection.query('COMMIT');

    return res.json({
      success: true,
      message: 'Suku cadang berhasil dinonaktifkan'
    });

  } catch (error) {
    if (connection) {
      const rolledBack = await rollbackTransaction(connection);
      if (!rolledBack) connection = null;
    }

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