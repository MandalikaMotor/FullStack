const pool = require('../config/postgres');

const mapSparepart = (item) => ({
  id: item.id,
  kode: item.sku,
  nama: item.name,
  kategori: item.category,
  harga: Number(item.selling_price),
  hargaBeli: Number(item.purchase_price),
  stok: Number(item.stock),
  stokReserved: Number(item.reserved_stock),
  minStok: Number(item.minimum_stock)
});

const getSpareparts = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, sku, name, category, purchase_price,
             selling_price, stock, reserved_stock,
             minimum_stock, is_active
      FROM app.spare_parts
      WHERE is_active = TRUE
      ORDER BY id ASC
    `);

    return res.status(200).json({
      success: true,
      message: 'Data sparepart berhasil diambil.',
      data: result.rows.map(mapSparepart)
    });
  } catch (error) {
    console.error('Get spareparts error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data sparepart.'
    });
  }
};

const createSparepart = async (req, res) => {
  const { nama, kategori, hargaBeli, harga, stok, minStok } = req.body;

  const purchasePrice = Number(hargaBeli);
  const sellingPrice = Number(harga);
  const stock = Number(stok);
  const minimumStock = Number(minStok ?? 0);

  if (
    !nama?.trim() ||
    hargaBeli === undefined ||
    harga === undefined ||
    stok === undefined ||
    ![purchasePrice, sellingPrice, stock, minimumStock].every(Number.isFinite) ||
    purchasePrice < 0 ||
    sellingPrice < 0 ||
    !Number.isInteger(stock) ||
    stock < 0 ||
    !Number.isInteger(minimumStock) ||
    minimumStock < 0
  ) {
    return res.status(400).json({
      success: false,
      message: 'Data sparepart tidak valid. Periksa nama, harga, dan stok.'
    });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query('LOCK TABLE app.spare_parts IN EXCLUSIVE MODE');

    const latest = await client.query(`
      SELECT COALESCE(MAX(id), 0) + 1 AS next_id
      FROM app.spare_parts
    `);

    const id = Number(latest.rows[0].next_id);
    const sku = `SP-${String(id).padStart(3, '0')}`;

    const result = await client.query(`
      INSERT INTO app.spare_parts (
        id, sku, name, category, purchase_price,
        selling_price, stock, reserved_stock,
        minimum_stock, is_active
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, 0, $8, TRUE)
      RETURNING *
    `, [
      id,
      sku,
      nama.trim(),
      kategori?.trim() || 'Mesin',
      purchasePrice,
      sellingPrice,
      stock,
      minimumStock
    ]);

    await client.query('COMMIT');

    return res.status(201).json({
      success: true,
      message: 'Sparepart berhasil ditambahkan.',
      data: mapSparepart(result.rows[0])
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Create sparepart error:', error.message);

    return res.status(error.code === '23505' ? 409 : 500).json({
      success: false,
      message: error.code === '23505'
        ? 'Kode sparepart sudah digunakan.'
        : 'Gagal menambahkan sparepart.'
    });
  } finally {
    client.release();
  }
};

const updateSparepart = async (req, res) => {
  const id = Number(req.params.id);
  const { nama, kategori, hargaBeli, harga, stok, minStok } = req.body;

  const purchasePrice = Number(hargaBeli);
  const sellingPrice = Number(harga);
  const stock = Number(stok);
  const minimumStock = Number(minStok);

  if (
    !Number.isInteger(id) ||
    id <= 0 ||
    !nama?.trim() ||
    ![purchasePrice, sellingPrice, stock, minimumStock].every(Number.isFinite) ||
    purchasePrice < 0 ||
    sellingPrice < 0 ||
    !Number.isInteger(stock) ||
    stock < 0 ||
    !Number.isInteger(minimumStock) ||
    minimumStock < 0
  ) {
    return res.status(400).json({
      success: false,
      message: 'Data edit sparepart tidak valid.'
    });
  }

  try {
    const result = await pool.query(`
      UPDATE app.spare_parts
      SET name = $1,
          category = $2,
          purchase_price = $3,
          selling_price = $4,
          stock = $5,
          minimum_stock = $6,
          updated_at = NOW()
      WHERE id = $7 AND is_active = TRUE
      RETURNING *
    `, [
      nama.trim(),
      kategori?.trim() || 'Mesin',
      purchasePrice,
      sellingPrice,
      stock,
      minimumStock,
      id
    ]);

    if (!result.rowCount) {
      return res.status(404).json({
        success: false,
        message: 'Sparepart tidak ditemukan.'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Sparepart berhasil diperbarui.',
      data: mapSparepart(result.rows[0])
    });
  } catch (error) {
    console.error('Update sparepart error:', error.message);

    return res.status(400).json({
      success: false,
      message: 'Gagal memperbarui sparepart. Periksa stok dan stok reserved.'
    });
  }
};

const restockSparepart = async (req, res) => {
  const id = Number(req.params.id);
  const qty = Number(req.body.qty);

  if (
    !Number.isInteger(id) ||
    id <= 0 ||
    !Number.isInteger(qty) ||
    qty <= 0
  ) {
    return res.status(400).json({
      success: false,
      message: 'ID dan jumlah restok harus berupa bilangan bulat positif.'
    });
  }

  try {
    const result = await pool.query(`
      UPDATE app.spare_parts
      SET stock = stock + $1,
          updated_at = NOW()
      WHERE id = $2
        AND is_active = TRUE
      RETURNING *
    `, [qty, id]);

    if (!result.rowCount) {
      return res.status(404).json({
        success: false,
        message: 'Sparepart tidak ditemukan.'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Stok berhasil ditambahkan.',
      data: mapSparepart(result.rows[0])
    });
  } catch (error) {
    console.error('Restock sparepart error:', error.message);
    return res.status(400).json({
      success: false,
      message: 'Gagal menambahkan stok.'
    });
  }
};

const deleteSparepart = async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      success: false,
      message: 'ID sparepart tidak valid.'
    });
  }

  try {
    const result = await pool.query(`
      UPDATE app.spare_parts
      SET is_active = FALSE,
          updated_at = NOW()
      WHERE id = $1 AND is_active = TRUE
      RETURNING id
    `, [id]);

    if (!result.rowCount) {
      return res.status(404).json({
        success: false,
        message: 'Sparepart tidak ditemukan.'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Sparepart berhasil dinonaktifkan.'
    });
  } catch (error) {
    console.error('Delete sparepart error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Gagal menonaktifkan sparepart.'
    });
  }
};

const updateSparepartCategory = async (req, res) => {
  const { oldCategory, newCategory } = req.body;

  const oldName = typeof oldCategory === 'string' ? oldCategory.trim() : '';
  const newName = typeof newCategory === 'string' ? newCategory.trim() : '';

  if (!oldName || !newName) {
    return res.status(400).json({
      success: false,
      message: 'Kategori lama dan kategori baru wajib diisi.'
    });
  }

  if (oldName === newName) {
    return res.status(400).json({
      success: false,
      message: 'Kategori baru harus berbeda dari kategori lama.'
    });
  }

  try {
    const result = await pool.query(`
      UPDATE app.spare_parts
      SET category = $1,
          updated_at = NOW()
      WHERE category = $2
        AND is_active = TRUE
      RETURNING id
    `, [newName, oldName]);

    return res.status(200).json({
      success: true,
      message: 'Kategori sparepart berhasil diperbarui.',
      updatedCount: result.rowCount
    });
  } catch (error) {
    console.error('Update sparepart category error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui kategori sparepart.'
    });
  }
};
module.exports = {
  getSpareparts,
  createSparepart,
  updateSparepart,
  restockSparepart,
  deleteSparepart,
  updateSparepartCategory
};

