
require('dotenv').config();

const fs = require('fs');
const path = require('path');
const db = require('../src/config/postgres');

const sqlFiles = [
  'schema.postgresql.sql',
  'catalog.postgresql.sql',
  'anomaly.postgresql.sql'
];

async function testSchema() {
  let client;
  let transactionStarted = false;

  try {
    const scripts = sqlFiles.map(file => {
      const filePath = path.join(
        __dirname,
        '../database',
        file
      );

      const sql = fs.readFileSync(filePath, 'utf8')
        .replace(/^\uFEFF/, '')
        .trim();

      if (
        !/^BEGIN;/i.test(sql) ||
        !/COMMIT;\s*$/i.test(sql)
      ) {
        throw new Error(
          `Format transaksi SQL tidak sesuai: ${file}`
        );
      }

      return {
        file,
        sql: sql
          .replace(/^BEGIN;/i, '')
          .replace(/COMMIT;\s*$/i, '')
      };
    });

    client = await db.connect();

    await client.query('BEGIN');
    transactionStarted = true;

    await client.query(
      'SET LOCAL lock_timeout = 2000'
    );

    await client.query(
      'SET LOCAL statement_timeout = 15000'
    );

    const existing = await client.query(`
      SELECT nspname
      FROM pg_namespace
      WHERE nspname = 'app'
    `);

    if (existing.rowCount > 0) {
      throw new Error(
        'Schema app sudah tersedia. Pengujian dibatalkan.'
      );
    }

    console.log('=== PENGUJIAN SCHEMA SUPABASE ===');

    for (const script of scripts) {
      await client.query(script.sql);
      console.log(`[OK] ${script.file}`);
    }

    const result = await client.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'app'
        AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);

    console.table(result.rows);

    const expectedTables = [
      'payments',
      'users',
      'services',
      'spare_parts',
      'stock_movements',
      'transactions',
      'transaction_items',
      'transaction_anomalies'
    ];

    const actualTables = result.rows.map(
      row => row.table_name
    );

    const missingTables = expectedTables.filter(
      table => !actualTables.includes(table)
    );

    if (missingTables.length > 0) {
      throw new Error(
        `Tabel belum lengkap: ${missingTables.join(', ')}`
      );
    }

    const serviceCode = await client.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'app'
        AND table_name = 'services'
        AND column_name = 'code'
    `);

    if (serviceCode.rowCount !== 1) {
      throw new Error('Kolom kode jasa belum tersedia');
    }

    console.log('Total tabel:', result.rows.length);
    console.log('[OK] Kolom kode jasa tersedia');

    await client.query('ROLLBACK');
    transactionStarted = false;

    console.log('Pengujian schema berhasil.');
    console.log('Seluruh perubahan dibatalkan.');

  } catch (error) {
    console.error('Pengujian gagal:', error.message);
    process.exitCode = 1;

  } finally {
    if (client) {
      let discardConnection = false;

      if (transactionStarted) {
        try {
          await client.query('ROLLBACK');
        } catch (error) {
          discardConnection = true;
          console.error('Rollback gagal:', error.message);
          process.exitCode = 1;
        }
      }

      client.release(discardConnection);
    }

    await db.end();
  }
}

testSchema();
