
require('dotenv').config();

const fs = require('fs');
const path = require('path');
const db = require('../src/config/postgres');

const sqlFiles = [
  'schema.postgresql.sql',
  'catalog.postgresql.sql',
  'anomaly.postgresql.sql'
];

async function applySchema() {
  let client;
  let transactionStarted = false;
  let discardConnection = false;

  try {
    const scripts = sqlFiles.map(file => {
      const sql = fs.readFileSync(
        path.join(__dirname, '../database', file),
        'utf8'
      ).replace(/^\uFEFF/, '').trim();

      if (
        !/^BEGIN;/i.test(sql) ||
        !/COMMIT;\s*$/i.test(sql)
      ) {
        throw new Error(`Format SQL tidak valid: ${file}`);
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
        'Schema app sudah tersedia. Migrasi dibatalkan.'
      );
    }

    console.log('=== MIGRASI DATABASE SUPABASE ===');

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

    if (
      actualTables.length !== expectedTables.length ||
      expectedTables.some(
        table => !actualTables.includes(table)
      )
    ) {
      throw new Error('Struktur tabel belum sesuai.');
    }

    const serviceCode = await client.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'app'
        AND table_name = 'services'
        AND column_name = 'code'
    `);

    if (serviceCode.rowCount !== 1) {
      throw new Error('Kolom kode jasa belum tersedia.');
    }

    console.table(result.rows);

    await client.query('COMMIT');
    transactionStarted = false;

    console.log('Total tabel:', result.rows.length);
    console.log('Migrasi Supabase berhasil.');
    console.log('Schema app berhasil dibuat.');

  } catch (error) {
    console.error('Migrasi gagal:', error.message);
    process.exitCode = 1;

  } finally {
    if (client) {
      if (transactionStarted) {
        try {
          await client.query('ROLLBACK');
          console.log('Perubahan dibatalkan.');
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

applySchema();
