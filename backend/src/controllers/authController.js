const db = require('../config/postgres');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Registrasi akun Kasir
const register = async (req, res) => {
  try {
    const {
      fullName,
      username,
      whatsapp,
      password,
      confirmPassword,
      role = 'kasir'
    } = req.body || {};

    if (role !== 'kasir') {
      return res.status(403).json({
        success: false,
        message: 'Pendaftaran publik hanya untuk akun Kasir'
      });
    }

    if (
      typeof fullName !== 'string' ||
      typeof username !== 'string' ||
      typeof whatsapp !== 'string' ||
      typeof password !== 'string' ||
      !fullName.trim() ||
      fullName.trim().length > 100 ||
      password.length < 8 ||
      Buffer.byteLength(password, 'utf8') > 72
    ) {
      return res.status(400).json({
        success: false,
        message: 'Data registrasi tidak valid'
      });
    }

    const normalizedUsername = username.trim().toLowerCase();

    const normalizedWhatsapp = whatsapp.replace(/[\s-]/g, '');

    if (!/^[a-z0-9._]{3,50}$/.test(normalizedUsername)) {
      return res.status(400).json({
        success: false,
        message: 'Username harus terdiri dari 3-50 karakter yang valid'
      });
    }

    if (!/^(?:\+62|62|08)\d{8,12}$/.test(normalizedWhatsapp)) {
      return res.status(400).json({
        success: false,
        message: 'Nomor WhatsApp tidak valid'
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Konfirmasi kata sandi tidak sesuai'
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await db.query(
      `INSERT INTO app.users
      (name, username, whatsapp, password_hash, role, status)
      VALUES ($1, $2, $3, $4, 'kasir', 'pending')`,
      [
        fullName.trim(),
        normalizedUsername,
        normalizedWhatsapp,
        passwordHash
      ]
    );

    return res.status(201).json({
      success: true,
      message: 'Registrasi berhasil. Menunggu persetujuan Owner'
    });

  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Username sudah terdaftar'
      });
    }

    console.error('Register error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Registrasi gagal'
    });
  }
};

// Login Owner dan Kasir
const login = async (req, res) => {
  try {
    const { username, password, role } = req.body || {};

    if (
      typeof username !== 'string' ||
      typeof password !== 'string' ||
      !username.trim() ||
      username.trim().length > 50 ||
      !password ||
      Buffer.byteLength(password, 'utf8') > 72
    ) {
      return res.status(400).json({
        success: false,
        message: 'Username dan password tidak valid'
      });
    }

    const { rows: users } = await db.query(
      `SELECT
        id,
        name,
        username,
        whatsapp,
        password_hash,
        role,
        status,
        token_version
       FROM app.users
       WHERE username = $1
       AND deleted_at IS NULL`,
      [username.trim().toLowerCase()]
    );

    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Username atau password salah'
      });
    }

    const user = users[0];

    const validPassword = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!validPassword) {
      return res.status(401).json({
        success: false,
        message: 'Username atau password salah'
      });
    }

    // Validasi status akun
    if (user.status !== 'active') {
      const messages = {
        pending: 'Akun belum aktif atau belum disetujui Owner',
        rejected: 'Pendaftaran akun ditolak oleh Owner',
        inactive: 'Akun dinonaktifkan oleh Owner'
      };

      return res.status(403).json({
        success: false,
        message: messages[user.status] || 'Akun tidak aktif'
      });
    }

    // Validasi role
    if (role !== undefined && role !== user.role) {
      return res.status(403).json({
        success: false,
        message: 'Role yang dipilih tidak sesuai dengan akun'
      });
    }

    // Membuat JWT dengan versi sesi
    const token = jwt.sign(
      {
        id: user.id,
        role: user.role,
        token_version: user.token_version
      },
      process.env.JWT_SECRET,
      {
        algorithm: 'HS256',
        expiresIn: process.env.JWT_EXPIRES_IN || '8h'
      }
    );

    // Mencatat aktivitas login terakhir
    // Sekaligus memastikan akun tidak berubah saat login
    const result = await db.query(
      `UPDATE app.users
       SET last_login_at = NOW()
       WHERE id = $1
       AND status = 'active'
       AND deleted_at IS NULL
       AND token_version = $2`,
      [user.id, user.token_version]
    );

    if (result.rowCount === 0) {
      return res.status(403).json({
        success: false,
        message: 'Status akun berubah. Silakan login kembali'
      });
    }

    res.set('Cache-Control', 'no-store');

    return res.status(200).json({
      success: true,
      message: 'Login berhasil',
      token,
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        whatsapp: user.whatsapp,
        role: user.role,
        status: user.status
      }
    });

  } catch (error) {
    console.error('Login error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Login gagal'
    });
  }
};

module.exports = { register, login };