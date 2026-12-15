
require('dotenv').config();

const db = require('../src/config/postgres');

async function migrateCatalog() {
  let client;
  let discardConnection = false;

  try {
    client = await db.connect();
    await client.query('BEGIN');

    const services = await client.query(`
      INSERT INTO app.services (
        code,
        name,
        price,
        is_active
      )
      SELECT
        kode,
        nama,
        harga_jual,
        is_active
      FROM public.parts
      WHERE is_jasa = TRUE
      ON CONFLICT (code) DO NOTHING
      RETURNING id
    `);

    const spareParts = await client.query(`
      INSERT INTO app.spare_parts (
        sku,
        name,
        category,
        purchase_price,
        selling_price,
        stock,
        reserved_stock,
        minimum_stock,
        is_active
      )
      SELECT
        kode,
        nama,
        kategori,
        harga_beli,
        harga_jual,
        0,
        0,
        stok_minimum,
        is_active
      FROM public.parts
      WHERE is_jasa = FALSE
      ON CONFLICT (sku) DO NOTHING
      RETURNING id
    `);

    await client.query('COMMIT');

    console.log('=== MIGRASI KATALOG BERHASIL ===');
    console.log('Jasa ditambahkan:', services.rowCount);
    console.log('Sparepart ditambahkan:', spareParts.rowCount);
    console.log('Total:', services.rowCount + spareParts.rowCount);
    console.log('Dataset public tidak diubah.');
    console.log('Stok menunggu verifikasi fisik.');

  } catch (error) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        discardConnection = true;
        console.error('Rollback gagal:', rollbackError.message);
      }
    }

    console.error('Migrasi gagal:', error.message);
    process.exitCode = 1;

  } finally {
    if (client) {
      client.release(discardConnection);
    }

    await db.end();
  }
}

migrateCatalog();
