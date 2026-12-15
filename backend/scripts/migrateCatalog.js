require('dotenv').config();

const db = require('../src/config/postgres');

async function migrateCatalog() {
  try {
    const result = await db.query(`
      SELECT
        kode,
        nama,
        kategori,
        harga_beli,
        harga_jual,
        stok_awal,
        stok_minimum,
        is_jasa,
        is_active
      FROM public.parts
      ORDER BY kode
    `);

    const services = result.rows.filter(
      item => item.is_jasa === true
    );

    const spareParts = result.rows.filter(
      item => item.is_jasa === false
    );

    console.log('=== PREVIEW MIGRASI KATALOG ===');
    console.log('Total katalog:', result.rows.length);
    console.log('Total jasa servis:', services.length);
    console.log('Total sparepart:', spareParts.length);

    console.log('\nContoh data jasa servis:');
    console.table(services.slice(0, 5));

    console.log('\nContoh data sparepart:');
    console.table(spareParts.slice(0, 5));

    console.log('\nPreview migrasi berhasil.');
    console.log('Belum ada perubahan database.');

  } catch (error) {
    console.error('Migrasi gagal:', error.message);
    process.exitCode = 1;
  } finally {
    await db.end();
  }
}

migrateCatalog();