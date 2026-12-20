
require('dotenv').config();

const pool = require('./postgres');

async function testConnection() {
  try {
    const result = await pool.query('SELECT NOW()');

    console.log('Koneksi Supabase berhasil!');
    console.log('Waktu database:', result.rows[0].now);
  } catch (error) {
    console.error('Koneksi Supabase gagal:', error.message);
  } finally {
    await pool.end();
  }
}

testConnection();
