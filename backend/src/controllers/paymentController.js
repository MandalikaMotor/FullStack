const db = require('../config/postgres');
const { createHash, timingSafeEqual } = require('crypto');
const { settlePayment } = require('../services/paymentSettlementService');

// Pembuatan pembayaran harus melalui transaksi kasir
const createPayment = async (req, res) => {
  return res.status(410).json({
    success: false,
    message: 'Gunakan API transaksi kasir untuk membuat pembayaran'
  });
};

// Mengecek kepemilikan transaksi
const findPayment = async (orderId, user) => {
  const { rows: payments } = await db.query(
    `SELECT
        p.id,
        p.order_id,
        p.gross_amount,
        p.snap_token,
        p.redirect_url,
        t.id AS transaction_id,
        t.cashier_id
     FROM app.payments p
     INNER JOIN app.transactions t
       ON t.payment_id = p.id
     WHERE p.order_id = $1`,
    [orderId]
  );

  if (payments.length === 0) {
    return null;
  }

  const payment = payments[0];

  if (
    user.role !== 'owner' &&
    payment.cashier_id !== user.id
  ) {
    return null;
  }

  return payment;
};

// Mengecek dan memperbarui status pembayaran
const getPaymentStatus = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Autentikasi diperlukan'
      });
    }

    const { orderId } = req.params;

    const payment = await findPayment(orderId, req.user);

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Pembayaran tidak ditemukan'
      });
    }

    const result = await settlePayment(orderId);

    return res.status(200).json({
      success: true,
      ...result,
      gross_amount: Number(payment.gross_amount),
      token: payment.snap_token,
      redirect_url: payment.redirect_url
    });

  } catch (error) {
    console.error(
      'Payment status error:',
      error.message
    );

    return res.status(503).json({
      success: false,
      message: 'Status pembayaran belum dapat diverifikasi'
    });
  }
};

// Validasi signature notifikasi Midtrans
const isValidSignature = (body) => {
  const {
    order_id,
    status_code,
    gross_amount,
    signature_key
  } = body || {};

  const serverKey = process.env.MIDTRANS_SERVER_KEY;

  if (
    !serverKey ||
    typeof order_id !== 'string' ||
    typeof status_code !== 'string' ||
    typeof gross_amount !== 'string' ||
    typeof signature_key !== 'string' ||
    !/^[a-f0-9]{128}$/i.test(signature_key)
  ) {
    return false;
  }

  const expectedSignature = createHash('sha512')
    .update(
      order_id +
      status_code +
      gross_amount +
      serverKey
    )
    .digest('hex');

  return timingSafeEqual(
    Buffer.from(expectedSignature, 'hex'),
    Buffer.from(signature_key, 'hex')
  );
};

// Menerima notifikasi pembayaran Midtrans
const paymentNotification = async (req, res) => {
  try {
    if (!isValidSignature(req.body)) {
      return res.status(403).json({
        success: false,
        message: 'Signature Midtrans tidak valid'
      });
    }

    const { order_id } = req.body;

    if (
      !order_id.startsWith('MM-') ||
      order_id.length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: 'Order ID tidak valid'
      });
    }

    // Status tetap diverifikasi langsung ke Midtrans
    const result = await settlePayment(order_id);

    return res.status(200).json({
      success: true,
      message: 'Notifikasi pembayaran berhasil diproses',
      ...result
    });

  } catch (error) {
    console.error(
      'Payment notification error:',
      error.message
    );

    return res.status(500).json({
      success: false,
      message: 'Gagal memproses notifikasi pembayaran'
    });
  }
};

module.exports = {
  createPayment,
  getPaymentStatus,
  paymentNotification
};