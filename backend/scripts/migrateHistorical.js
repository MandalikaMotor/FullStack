require('dotenv').config();

const fs = require('fs');
const path = require('path');
const db = require('../src/config/postgres');

const apply = process.argv.includes('--apply');

async function main() {
  const client = await db.connect();

  try {
    await client.query('BEGIN');

    await client.query(
      'LOCK TABLE app.transactions IN SHARE ROW EXCLUSIVE MODE'
    );

    const existing = await client.query(
      "SELECT COUNT(*) AS total FROM app.transactions WHERE source = 'historical'"
    );

    if (Number(existing.rows[0].total) > 0) {
      throw new Error('Data historis sudah tersedia.');
    }

    const schema = fs.readFileSync(
      path.join(
        __dirname,
        '../database/historical.postgresql.sql'
      ),
      'utf8'
    )
      .replace(/^\s*BEGIN\s*;/i, '')
      .replace(/COMMIT\s*;\s*$/i, '');

    await client.query(schema);

    // Simpan kondisi stok sebelum migrasi
    const stockBefore = await client.query(`
      SELECT id, stock, reserved_stock
      FROM app.spare_parts
      ORDER BY id
    `);

    // Migrasi nota historis
    await client.query(`
      INSERT INTO app.transactions (
        invoice_number,
        cashier_id,
        source,
        original_invoice_number,
        original_invoice_date,
        subtotal,
        discount,
        total_amount,
        payment_method,
        payment_status,
        paid_at,
        created_at
      )
      SELECT
        'HIST-' || t.no_nota,
        NULL,
        'historical',
        t.no_nota,
        t.tanggal,
        t.total,
        0,
        t.total,

        CASE t.metode_bayar
          WHEN 'Tunai' THEN 'cash'
          WHEN 'QRIS' THEN 'qris'
          WHEN 'Transfer' THEN 'transfer'
        END,

        CASE
          WHEN t.payment_status = 'Berhasil'
            AND t.expected_amount = t.received_amount
            AND t.expected_amount = t.total
          THEN 'paid'
          ELSE 'needs_review'
        END,

        CASE
          WHEN t.payment_status = 'Berhasil'
            AND t.expected_amount = t.received_amount
            AND t.expected_amount = t.total
          THEN (
            t.tanggal + COALESCE(t.jam, TIME '00:00:00')
          ) AT TIME ZONE 'Asia/Jakarta'
          ELSE NULL
        END,

        (
          t.tanggal + COALESCE(t.jam, TIME '00:00:00')
        ) AT TIME ZONE 'Asia/Jakarta'

      FROM public.transactions t
    `);

    // Pertahankan informasi asli transaksi
    await client.query(`
      INSERT INTO app.historical_transaction_details (
        transaction_id,
        original_payment_status,
        expected_amount,
        received_amount,
        is_anomaly,
        anomaly_type,
        anomaly_score,
        is_synthetic,
        source_data
      )
      SELECT
        a.id,
        t.payment_status,
        t.expected_amount,
        t.received_amount,
        t.is_anomaly,
        t.anomaly_type,
        t.anomaly_score,
        t.is_synthetic,
        TO_JSONB(t)

      FROM public.transactions t

      JOIN app.transactions a
        ON a.original_invoice_number = t.no_nota
        AND a.source = 'historical'
    `);

    // Migrasi rincian barang dan jasa
    await client.query(`
      INSERT INTO app.transaction_items (
        transaction_id,
        item_type,
        service_id,
        spare_part_id,
        item_name,
        quantity,
        unit_price,
        unit_cost,
        subtotal,
        created_at
      )
      SELECT
        t.id,

        CASE
          WHEN p.is_jasa THEN 'service'
          ELSE 'spare_part'
        END,

        CASE
          WHEN p.is_jasa THEN s.id
          ELSE NULL
        END,

        CASE
          WHEN NOT p.is_jasa THEN sp.id
          ELSE NULL
        END,

        p.nama,
        i.jumlah,
        i.harga_satuan,
        NULL,
        i.subtotal,
        t.created_at

      FROM public.transaction_items i

      JOIN public.parts p
        ON p.kode = i.kode_part

      JOIN app.transactions t
        ON t.original_invoice_number = i.no_nota
        AND t.source = 'historical'

      LEFT JOIN app.services s
        ON s.code = p.kode

      LEFT JOIN app.spare_parts sp
        ON sp.sku = p.kode
    `);

    // Validasi hasil migrasi
    const { rows } = await client.query(`
      SELECT
        (
          SELECT COUNT(*)
          FROM public.transactions
        ) AS nota_asli,

        (
          SELECT COUNT(*)
          FROM app.transactions
          WHERE source = 'historical'
        ) AS nota_migrasi,

        (
          SELECT COUNT(*)
          FROM public.transaction_items
        ) AS item_asli,

        (
          SELECT COUNT(*)
          FROM app.transaction_items i
          JOIN app.transactions t
            ON t.id = i.transaction_id
          WHERE t.source = 'historical'
        ) AS item_migrasi,

        (
          SELECT COUNT(*)
          FROM app.historical_transaction_details
          WHERE is_anomaly = TRUE
        ) AS label_anomali,

        (
          SELECT COUNT(*)
          FROM app.transactions
          WHERE source = 'historical'
            AND payment_status = 'paid'
        ) AS nominal_terverifikasi,

        (
          SELECT COUNT(*)
          FROM app.transactions
          WHERE source = 'historical'
            AND payment_status = 'needs_review'
        ) AS perlu_verifikasi
    `);

    console.table(rows);

    const result = rows[0];

    if (
      result.nota_asli !== result.nota_migrasi ||
      result.item_asli !== result.item_migrasi
    ) {
      throw new Error('Jumlah data migrasi tidak sesuai');
    }

    const mismatch = await client.query(`
      SELECT COUNT(*) AS total
      FROM app.transactions t
      WHERE t.source = 'historical'
        AND t.total_amount IS DISTINCT FROM (
          SELECT SUM(i.subtotal)
          FROM app.transaction_items i
          WHERE i.transaction_id = t.id
        )
    `);

    if (Number(mismatch.rows[0].total) !== 0) {
      throw new Error('Nominal rincian transaksi tidak sesuai');
    }

    const stockAfter = await client.query(`
      SELECT id, stock, reserved_stock
      FROM app.spare_parts
      ORDER BY id
    `);

    if (
      JSON.stringify(stockBefore.rows) !==
      JSON.stringify(stockAfter.rows)
    ) {
      throw new Error('Stok berubah selama migrasi');
    }

    // Pengujian saja, belum disimpan permanen
    if (apply) {
      await client.query('COMMIT');
    } else {
      await client.query('ROLLBACK');
    }

    console.log('SUCCESS: Migrasi historis valid.');
    console.log('SUCCESS: Stok tidak berubah.');
    console.log(apply
      ? 'SUCCESS: Data historis tersimpan permanen.'
      : 'ROLLBACK: Mode pengujian.'
    );

  } catch (error) {
    await client.query('ROLLBACK');

    console.error('ERROR:', error.message);

    process.exitCode = 1;

  } finally {
    client.release();
    await db.end();
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});