require('dotenv').config();

const fs = require('fs');
const path = require('path');
const db = require('../src/config/postgres');

async function testSchema() {
  let client;

  try {
    const filePath = path.join(
      __dirname,
      '../database/schema.postgresql.sql'
    );

    const sql = fs.readFileSync(filePath, 'utf8');

    if (!/^\s*BEGIN;/i.test(sql) ||
        !/COMMIT;\s*$/i.test(sql)) {
      throw new Error('Format transaksi SQL tidak sesuai.');
    }

    const testSql = sql
      .replace(/^\s*BEGIN;/i, '')
      .replace(/COMMIT;\s*$/i, '');

    client = await db.connect();

    await client.query('BEGIN');
    await client.query('SET LOCAL lock_timeout = 2000');
    await client.query('SET LOCAL statement_timeout = 15000');

    const existing = await client.query(
      "SELECT schema_name FROM information_schema.schemata WHERE schema_name = 'app'"
    );

    if (existing.rowCount > 0) {
      throw new Error('Schema app sudah tersedia. Pengujian dibatalkan.');
    }

    await client.query(testSql);

    const result = await client.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'app'
      ORDER BY table_name
    `);

    console.log('=== HASIL PENGUJIAN SCHEMA ===');
    console.table(result.rows);
    console.log('Total tabel:', result.rows.length);

    await client.query('ROLLBACK');

    console.log('Pengujian schema berhasil.');
    console.log('Perubahan dibatalkan dengan ROLLBACK.');

  } catch (error) {
    if (client) {
      await client.query('ROLLBACK').catch(() => {});
    }

    console.error('Pengujian gagal:', error.message);
    process.exitCode = 1;

  } finally {
    if (client) {
      client.release();
    }

    await db.end();
  }
}

testSchema();
