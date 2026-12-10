const db = require('../config/db');
const snap = require('../config/midtrans');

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

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    // Kunci pembayaran agar tidak diproses dua kali
    const [payments] = await connection.execute(
      `SELECT id, order_id, gross_amount,
              transaction_status
       FROM payments
       WHERE order_id = ?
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
    const [transactions] = await connection.execute(
      `SELECT id, invoice_number, cashier_id,
              total_amount, payment_method,
              payment_status
       FROM transactions
       WHERE payment_id = ?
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

      await connection.commit();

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
      const [parts] = await connection.execute(
        `SELECT spare_part_id,
                SUM(quantity) AS quantity
         FROM transaction_items
         WHERE transaction_id = ?
           AND item_type = 'spare_part'
         GROUP BY spare_part_id
         ORDER BY spare_part_id ASC`,
        [transaction.id]
      );

      for (const part of parts) {
        const quantity = Number(part.quantity);

        if (
          !Number.isSafeInteger(quantity) ||
          quantity <= 0
        ) {
          throw new Error('Jumlah reservasi tidak valid');
        }

        if (newStatus === 'paid') {
          // Pembayaran berhasil:
          // kurangi stok fisik dan stok reservasi
          const [result] = await connection.execute(
            `UPDATE spare_parts
             SET stock = stock - ?,
                 reserved_stock = reserved_stock - ?
             WHERE id = ?
               AND stock >= ?
               AND reserved_stock >= ?`,
            [
              quantity,
              quantity,
              part.spare_part_id,
              quantity,
              quantity
            ]
          );

          if (result.affectedRows !== 1) {
            throw new Error(
              'Gagal menyelesaikan reservasi stok'
            );
          }

          // Catat pergerakan stok keluar
          await connection.execute(
            `INSERT INTO stock_movements (
              spare_part_id,
              user_id,
              movement_type,
              quantity,
              notes
            ) VALUES (?, ?, ?, ?, ?)`,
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
          const [result] = await connection.execute(
            `UPDATE spare_parts
             SET reserved_stock = reserved_stock - ?
             WHERE id = ?
               AND reserved_stock >= ?`,
            [
              quantity,
              part.spare_part_id,
              quantity
            ]
          );

          if (result.affectedRows !== 1) {
            throw new Error(
              'Gagal melepaskan reservasi stok'
            );
          }
        }
      }
    }

    // Perbarui status pembayaran Midtrans
    await connection.execute(
      `UPDATE payments
       SET transaction_status = ?,
           payment_type = ?
       WHERE id = ?`,
      [
        remotePayment.transaction_status,
        remotePayment.payment_type || null,
        payment.id
      ]
    );

    // Perbarui status transaksi kasir
    await connection.execute(
      `UPDATE transactions
       SET payment_status = ?,
           paid_at = CASE
             WHEN ? = 'paid' THEN NOW()
             ELSE NULL
           END
       WHERE id = ?`,
      [
        newStatus,
        newStatus,
        transaction.id
      ]
    );

    await connection.commit();

    return {
      order_id: orderId,
      transaction_id: transaction.id,
      transaction_status: remotePayment.transaction_status,
      payment_status: newStatus,
      payment_type: remotePayment.payment_type || null,
      already_processed: false
    };

  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error(
          'Settlement rollback error:',
          rollbackError.message
        );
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