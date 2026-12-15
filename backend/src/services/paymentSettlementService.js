
const db = require('../config/postgres');
const snap = require('../config/midtrans');

const {
  processTransactionAnomaly
} = require('./transactionAnomalyService');

// Menentukan status pembayaran berdasarkan respons Midtrans
const resolvePaymentStatus = (transaction) => {
  const status = transaction.transaction_status;

  if (status === 'settlement') {
    return 'paid';
  }

  if (
    status === 'capture' &&
    transaction.fraud_status === 'accept'
  ) {
    return 'paid';
  }

  if (status === 'deny' || status === 'failure') {
    return 'failed';
  }

  if (status === 'cancel' || status === 'expire') {
    return 'cancelled';
  }

  return 'pending';
};

// Memverifikasi metode pembayaran
const isPaymentTypeValid = (method, type) => {
  if (method === 'qris') {
    return type === 'qris';
  }

  if (method === 'virtual_account') {
    return [
      'bank_transfer',
      'echannel',
      'permata'
    ].includes(type);
  }

  return false;
};

// Verifikasi pembayaran dan penyelesaian reservasi stok
const settlePayment = async (orderId) => {
  if (
    typeof orderId !== 'string' ||
    !orderId.startsWith('MM-') ||
    orderId.length > 100
  ) {
    throw new Error('Order ID tidak valid');
  }

  // Ambil status langsung dari Midtrans
  const remotePayment = await snap.transaction.status(orderId);

  let connection;
  let committed = false;

  try {
    connection = await db.connect();
    await connection.query('BEGIN');

    // Kunci pembayaran agar tidak diproses dua kali
    const { rows: payments } = await connection.query(
      `SELECT id, order_id, gross_amount,
              transaction_status
       FROM app.payments
       WHERE order_id = $1
       FOR UPDATE`,
      [orderId]
    );

    if (payments.length === 0) {
      throw new Error('Pembayaran tidak ditemukan');
    }

    const payment = payments[0];

    // Pastikan nominal dan order ID sesuai
    if (
      remotePayment.order_id !== orderId ||
      Number(remotePayment.gross_amount) !==
      Number(payment.gross_amount)
    ) {
      throw new Error('Data pembayaran tidak sesuai');
    }

    // Ambil transaksi kasir yang terhubung
    const { rows: transactions } = await connection.query(
      `SELECT id, invoice_number, cashier_id,
              total_amount, payment_method,
              payment_status
       FROM app.transactions
       WHERE payment_id = $1
       FOR UPDATE`,
      [payment.id]
    );

    if (transactions.length === 0) {
      throw new Error(
        'Pembayaran belum terhubung dengan transaksi kasir'
      );
    }

    const transaction = transactions[0];

    if (
      Number(transaction.total_amount) !==
      Number(payment.gross_amount)
    ) {
      throw new Error('Nominal transaksi tidak sesuai');
    }

    const newStatus = resolvePaymentStatus(remotePayment);

    // Cegah transaksi selesai diproses kembali
    if (transaction.payment_status !== 'pending') {
      if (
        newStatus !== 'pending' &&
        newStatus !== transaction.payment_status
      ) {
        throw new Error(
          'Perubahan status membutuhkan pemeriksaan manual'
        );
      }

      await connection.query('COMMIT');
      committed = true;

      connection.release();
      connection = null;

      return {
        order_id: orderId,
        transaction_id: transaction.id,
        payment_status: transaction.payment_status,
        already_processed: true
      };
    }

    // Pastikan metode pembayaran sesuai
    if (
      newStatus === 'paid' &&
      !isPaymentTypeValid(
        transaction.payment_method,
        remotePayment.payment_type
      )
    ) {
      throw new Error('Metode pembayaran tidak sesuai');
    }

    // Selesaikan reservasi jika pembayaran sudah final
    if (newStatus !== 'pending') {
      const { rows: parts } = await connection.query(
        `SELECT spare_part_id,
                SUM(quantity) AS quantity
         FROM app.transaction_items
         WHERE transaction_id = $1
           AND item_type = 'spare_part'
         GROUP BY spare_part_id
         ORDER BY spare_part_id ASC`,
        [transaction.id]
      );

      for (const part of parts) {
        const quantity = Number(part.quantity);

        if (
          !Number.isSafeInteger(quantity) ||
          quantity <= 0 ||
          quantity > 2147483647
        ) {
          throw new Error('Jumlah reservasi tidak valid');
        }

        if (newStatus === 'paid') {
          // Pembayaran berhasil:
          // kurangi stok fisik dan stok reservasi
          const result = await connection.query(
            `UPDATE app.spare_parts
             SET stock = stock - $1,
                 reserved_stock = reserved_stock - $1
             WHERE id = $2
               AND stock >= $1
               AND reserved_stock >= $1`,
            [
              quantity,
              part.spare_part_id
            ]
          );

          if (result.rowCount !== 1) {
            throw new Error(
              'Gagal menyelesaikan reservasi stok'
            );
          }

          // Catat pergerakan stok keluar
          await connection.query(
            `INSERT INTO app.stock_movements (
              spare_part_id,
              user_id,
              movement_type,
              quantity,
              notes
            ) VALUES ($1, $2, $3, $4, $5)`,
            [
              part.spare_part_id,
              transaction.cashier_id,
              'out',
              quantity,
              `Penjualan ${transaction.invoice_number}`
            ]
          );

        } else {
          // Pembayaran gagal atau dibatalkan:
          // lepaskan reservasi tanpa mengurangi stok fisik
          const result = await connection.query(
            `UPDATE app.spare_parts
             SET reserved_stock = reserved_stock - $1
             WHERE id = $2
               AND reserved_stock >= $1`,
            [
              quantity,
              part.spare_part_id
            ]
          );

          if (result.rowCount !== 1) {
            throw new Error(
              'Gagal melepaskan reservasi stok'
            );
          }
        }
      }
    }

    // Perbarui status pembayaran Midtrans
    await connection.query(
      `UPDATE app.payments
       SET transaction_status = $1,
           payment_type = $2
       WHERE id = $3`,
      [
        remotePayment.transaction_status,
        remotePayment.payment_type || null,
        payment.id
      ]
    );

    // Perbarui status transaksi kasir
    await connection.query(
      `UPDATE app.transactions
       SET payment_status = $1,
           paid_at = CASE
             WHEN $3::BOOLEAN THEN NOW()
             ELSE NULL
           END
       WHERE id = $2`,
      [
        newStatus,
        transaction.id,
        newStatus === 'paid'
      ]
    );

    // Simpan perubahan pembayaran dan stok
    await connection.query('COMMIT');
    committed = true;

    // Lepaskan koneksi sebelum menjalankan AI
    connection.release();
    connection = null;

    // Jalankan deteksi anomali hanya untuk transaksi lunas
    if (newStatus === 'paid') {
      void processTransactionAnomaly(transaction.id);
    }

    return {
      order_id: orderId,
      transaction_id: transaction.id,
      transaction_status: remotePayment.transaction_status,
      payment_status: newStatus,
      payment_type: remotePayment.payment_type || null,
      already_processed: false
    };

  } catch (error) {
    if (connection && !committed) {
      try {
        await connection.query('ROLLBACK');

      } catch (rollbackError) {
        console.error(
          'Settlement rollback error:',
          rollbackError.message
        );

        connection.release(true);
        connection = null;
      }
    }

    throw error;

  } finally {
    if (connection) {
      connection.release();
    }
  }
};

module.exports = {
  settlePayment
};
