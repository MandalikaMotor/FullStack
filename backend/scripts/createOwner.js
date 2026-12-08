
require('dotenv').config();

const db = require('../src/config/db');
const bcrypt = require('bcryptjs');

const createOwner = async () => {
  try {
    const name = 'Owner Mandalika Motor';
    const email = process.env.OWNER_EMAIL;
    const password = process.env.OWNER_PASSWORD;

    if (
      !email ||
      !password ||
      password.length < 12 ||
      Buffer.byteLength(password, 'utf8') > 72
    ) {
      throw new Error('Konfigurasi akun Owner tidak valid');
    }

    const [users] = await db.execute(
      'SELECT id FROM users WHERE email = ?',
      [email.trim().toLowerCase()]
    );

    if (users.length > 0) {
      console.log('Email sudah terdaftar');
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await db.execute(
      `INSERT INTO users
      (name, email, password_hash, role, status)
      VALUES (?, ?, ?, 'owner', 'active')`,
      [name, email.trim().toLowerCase(), passwordHash]
    );

    console.log('Akun Owner berhasil dibuat!');

  } catch (error) {
    console.error('Create owner error:', error.message);
    process.exitCode = 1;
  } finally {
    await db.end();
  }
};

createOwner();
