require('dotenv').config();

const db = require('../src/config/db');
const bcrypt = require('bcryptjs');

const createOwner = async () => {
  try {
    const name = 'Owner Mandalika Motor';
    const username = process.env.OWNER_USERNAME
      ?.trim().toLowerCase();

    const password = process.env.OWNER_PASSWORD;

    if (
      !username ||
      !/^[a-z0-9._]{3,50}$/.test(username) ||
      !password ||
      password.length < 12 ||
      Buffer.byteLength(password, 'utf8') > 72
    ) {
      throw new Error('Konfigurasi akun Owner tidak valid');
    }

    const [users] = await db.execute(
      'SELECT id FROM users WHERE username = ?',
      [username]
    );

    if (users.length > 0) {
      console.log('Username sudah terdaftar');
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await db.execute(
      `INSERT INTO users
      (name, username, password_hash, role, status)
      VALUES (?, ?, ?, 'owner', 'active')`,
      [name, username, passwordHash]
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