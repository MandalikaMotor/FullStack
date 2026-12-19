require('dotenv').config();
const pool = require('./src/config/postgres');

async function check() {
  try {
    const result = await pool.query(`
      SELECT
        conrelid::regclass AS table_name,
        conname AS constraint_name,
        pg_get_constraintdef(oid) AS definition
      FROM pg_constraint
      WHERE connamespace = 'app'::regnamespace
        AND conrelid IN (
          'app.transaction_items'::regclass,
          'app.stock_movements'::regclass,
          'app.services'::regclass
        )
      ORDER BY table_name, constraint_name;
    `);

    console.table(result.rows);
  } catch (error) {
    console.error(error.message);
  } finally {
    await pool.end();
  }
}

check();
