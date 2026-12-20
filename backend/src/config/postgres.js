
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const caPath = path.join(__dirname, 'prod-ca-2021.crt');

const pool = new Pool({
  host: process.env.PG_HOST,
  port: Number(process.env.PG_PORT || 5432),
  user: process.env.PG_USER,
  password: process.env.PG_PASSWORD,
  database: process.env.PG_DATABASE || 'postgres',

  ssl: {
    rejectUnauthorized: true,
    ca: fs.readFileSync(caPath, 'utf8')
  },

  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,

  options: '-c search_path=app -c timezone=Asia/Jakarta'
});

pool.on('error', (error) => {
  console.error('PostgreSQL connection error:', error.message);
});

module.exports = pool;
