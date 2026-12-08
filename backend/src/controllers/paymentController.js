
const snap = require('../config/midtrans');
const db = require('../config/db');
const { randomUUID } = require('crypto');

// Membuat transaksi pembayaran
const createPayment = async (req, res) => {
  try {
    const { gross_amount } = req.body;

    if (!Number.isSafeInteger(gross_amount) || gross_amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Nominal pembayaran tidak valid'
      });
    }

    const orderId = `MM-${randomUUID()}`;

    const parameter = {
      transaction_details: {
        order_id: orderId,
        gross_amount: gross_amount
      }
    };

    // Membuat transaksi di Midtrans
    const transaction = await snap.createTransaction(parameter);

    // Menyimpan transaksi ke database
    await db.execute(
      `INSERT INTO payments
        (order_id, gross_amount, transaction_status)
       VALUES (?, ?, ?)`,
      [orderId, gross_amount, 'pending']
    );

    return res.status(200).json({
      success: true,
      message: 'Transaksi Midtrans berhasil dibuat',
      order_id: orderId,
      token: transaction.token,
      redirect_url: transaction.redirect_url
    });

  } catch (error) {
    console.error('Create payment error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal membuat transaksi pembayaran'
    });
  }
};

// Mengecek status pembayaran
const getPaymentStatus = async (req, res) => {
  try {
    const { orderId } = req.params;

    const transaction = await snap.transaction.status(orderId);

    return res.status(200).json({
      success: true,
      order_id: transaction.order_id,
      transaction_status: transaction.transaction_status,
      payment_type: transaction.payment_type,
      gross_amount: transaction.gross_amount
    });

  } catch (error) {
    console.error('Payment status error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal mendapatkan status pembayaran'
    });
  }
};

// Menerima notifikasi pembayaran Midtrans
const paymentNotification = async (req, res) => {
  try {
    const { order_id } = req.body;

    if (typeof order_id !== 'string' || !order_id.startsWith('MM-')) {
      return res.status(400).json({
        success: false,
        message: 'Order ID tidak valid'
      });
    }

    // Memastikan transaksi tersedia di database
    const [payments] = await db.execute(
      'SELECT * FROM payments WHERE order_id = ?',
      [order_id]
    );

    if (payments.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Transaksi tidak ditemukan'
      });
    }

    // Verifikasi status langsung ke Midtrans
    const transaction = await snap.transaction.status(order_id);

    // Memastikan Order ID dan nominal sesuai
    if (
      transaction.order_id !== order_id ||
      Number(transaction.gross_amount) !==
      Number(payments[0].gross_amount)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Data pembayaran tidak sesuai'
      });
    }

    // Memperbarui status pembayaran di database
    await db.execute(
      `UPDATE payments
       SET transaction_status = ?, payment_type = ?
       WHERE order_id = ?`,
      [
        transaction.transaction_status,
        transaction.payment_type || null,
        order_id
      ]
    );

    console.log('Status pembayaran diperbarui:', {
      order_id: transaction.order_id,
      transaction_status: transaction.transaction_status,
      payment_type: transaction.payment_type,
      gross_amount: transaction.gross_amount
    });

    return res.status(200).json({
      success: true,
      message: 'Status pembayaran berhasil diperbarui',
      order_id: transaction.order_id,
      transaction_status: transaction.transaction_status,
      payment_type: transaction.payment_type || null
    });

  } catch (error) {
    console.error('Webhook error:', error.message);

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
