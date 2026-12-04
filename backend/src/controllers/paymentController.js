const snap = require('../config/midtrans');
const { randomUUID } = require('crypto');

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

    const transaction = await snap.createTransaction(parameter);

    return res.status(200).json({
      success: true,
      message: 'Transaksi Midtrans berhasil dibuat',
      order_id: orderId,
      token: transaction.token,
      redirect_url: transaction.redirect_url
    });

  } catch (error) {
    console.error('Midtrans error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal membuat transaksi pembayaran'
    });
  }
};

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

module.exports = { createPayment, getPaymentStatus };