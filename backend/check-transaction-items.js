require('dotenv').config();
const pool = require('./src/config/postgres');

async function check() {
  try {
    const result = await pool.query(`
      SELECT
        table_name,
        column_name,
        data_type,
        is_nullable,
        column_default
      FROM information_schema.columns
      WHERE table_schema = 'app'
        AND table_name IN (
          'transaction_items',
          'stock_movements',
          'services'
        )
      ORDER BY table_name, ordinal_position;
    `);

    console.table(result.rows);
  } catch (error) {
    console.error(error.message);
  } finally {
    await pool.end();
  }
}

check();
