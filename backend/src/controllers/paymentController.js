const { snap } = require('../config/midtrans');
const pool = require('../config/postgres');
const { analyzeTransactionAnomaly } = require('./anomalyController');

const createPayment = async (req, res) => {
  const {
    order_id,
    payment_method,
    customer_name,
    customer_phone,
    items,
  } = req.body;

  const cashierId = Number(req.user?.id);

  const methods = {
    QRIS: { db: 'qris', midtrans: 'other_qris' },
    'VA BCA': { db: 'virtual_account', midtrans: 'bca_va' },
  };

  const method = methods[payment_method];

  if (
    !order_id ||
    typeof order_id !== 'string' ||
    !method ||
    !Array.isArray(items) ||
    items.length === 0 ||
    !Number.isInteger(cashierId) ||
    cashierId <= 0
  ) {
    return res.status(400).json({
      success: false,
      message: 'Data pembayaran tidak valid.',
    });
  }

  let client;
  let transactionId;

  try {
    client = await pool.connect();
    await client.query('BEGIN');

    const preparedItems = [];
    let subtotal = 0;

    for (const item of items) {
      const quantity = Number(item.qty);

      if (!Number.isInteger(quantity) || quantity <= 0) {
        throw new Error('Jumlah item tidak valid.');
      }

      if (item.type === 'part') {
        const partId = Number(item.id);

        if (!Number.isInteger(partId) || partId <= 0) {
          throw new Error('ID sparepart tidak valid.');
        }

        const result = await client.query(
          `SELECT id, name, purchase_price, selling_price,
                  stock, reserved_stock
           FROM app.spare_parts
           WHERE id = $1 AND is_active = TRUE
           FOR UPDATE`,
          [partId]
        );

        if (!result.rows.length) {
          throw new Error('Sparepart tidak ditemukan.');
        }

        const part = result.rows[0];
        const available = Number(part.stock) - Number(part.reserved_stock);

        if (available < quantity) {
          throw new Error(
            'Stok ' + part.name + ' tidak mencukupi. Tersedia: ' + available
          );
        }

        const unitPrice = Number(part.selling_price);
        const unitCost = Number(part.purchase_price);
        const itemSubtotal = unitPrice * quantity;

        if (
          !Number.isSafeInteger(unitPrice) ||
          !Number.isSafeInteger(unitCost) ||
          !Number.isSafeInteger(itemSubtotal)
        ) {
          throw new Error('Harga sparepart tidak valid.');
        }

        preparedItems.push({
          type: 'spare_part',
          sparePartId: part.id,
          name: part.name,
          quantity,
          unitPrice,
          unitCost,
          subtotal: itemSubtotal,
        });

        subtotal += itemSubtotal;
      } else if (item.type === 'servis') {
        const name = typeof item.nama === 'string' ? item.nama.trim() : '';
        const unitPrice = Number(item.harga);
        const itemSubtotal = unitPrice * quantity;

        if (
          !name ||
          !Number.isSafeInteger(unitPrice) ||
          unitPrice < 0 ||
          !Number.isSafeInteger(itemSubtotal)
        ) {
          throw new Error('Data jasa tidak valid.');
        }

        preparedItems.push({
          type: 'manual_service',
          sparePartId: null,
          name,
          quantity,
          unitPrice,
          unitCost: null,
          subtotal: itemSubtotal,
        });

        subtotal += itemSubtotal;
      } else {
        throw new Error('Jenis item transaksi tidak dikenal.');
      }

      if (!Number.isSafeInteger(subtotal)) {
        throw new Error('Total transaksi tidak valid.');
      }
    }

    if (subtotal <= 0) {
      throw new Error('Total pembayaran harus lebih dari nol.');
    }

    const paymentResult = await client.query(
      `INSERT INTO app.payments (
        order_id, gross_amount, transaction_status
      )
      VALUES ($1, $2, 'pending')
      RETURNING id`,
      [order_id.trim(), subtotal]
    );

    const paymentId = paymentResult.rows[0].id;

    const transactionResult = await client.query(
      `INSERT INTO app.transactions (
        invoice_number, cashier_id, source,
        customer_name, customer_phone,
        motorcycle, license_plate,
        subtotal, discount, total_amount,
        payment_method, payment_status, payment_id
      )
      VALUES (
        $1, $2, 'pos', $3, $4, $5, $6,
        $7, 0, $7, $8, 'pending', $9
      )
      RETURNING id`,
      [
        order_id.trim(),
        cashierId,
        customer_name || 'Pelanggan Umum',
        customer_phone && customer_phone !== '-' ? customer_phone : null,
        req.body.motor || null,
        req.body.platNomor || null,
        subtotal,
        method.db,
        paymentId,
      ]
    );

    transactionId = transactionResult.rows[0].id;

    const reservationTotals = new Map();

    for (const item of preparedItems) {
      if (item.type === 'spare_part') {
        const partId = Number(item.sparePartId);
        reservationTotals.set(
          partId,
          (reservationTotals.get(partId) || 0) + item.quantity
        );
      }
    }

    for (const [partId, quantity] of reservationTotals) {
      const reserveResult = await client.query(
        `UPDATE app.spare_parts
         SET reserved_stock = reserved_stock + $1,
             updated_at = NOW()
         WHERE id = $2
           AND is_active = TRUE
           AND stock - reserved_stock >= $1
         RETURNING id`,
        [quantity, partId]
      );

      if (reserveResult.rowCount !== 1) {
        throw new Error('Stok sparepart tidak mencukupi untuk reservasi.');
      }
    }

    for (const item of preparedItems) {
      await client.query(
        `INSERT INTO app.transaction_items (
          transaction_id, item_type, spare_part_id,
          item_name, quantity, unit_price, unit_cost, subtotal
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          transactionId,
          item.type,
          item.sparePartId,
          item.name,
          item.quantity,
          item.unitPrice,
          item.unitCost,
          item.subtotal,
        ]
      );
    }

    await client.query('COMMIT');

    const parameter = {
      transaction_details: {
        order_id: order_id.trim(),
        gross_amount: subtotal,
      },
      customer_details: {
        first_name: customer_name || 'Pelanggan Mandalika Motor',
        phone: customer_phone && customer_phone !== '-' ? customer_phone : '',
      },
      enabled_payments: [method.midtrans],
    };

    const midtransResponse = await snap.createTransaction(parameter);

    await pool.query(
      `UPDATE app.payments
       SET snap_token = $1, redirect_url = $2, updated_at = NOW()
       WHERE order_id = $3`,
      [
        midtransResponse.token,
        midtransResponse.redirect_url,
        order_id.trim(),
      ]
    );

    return res.status(201).json({
      success: true,
      message: 'Pembayaran berhasil dibuat.',
      snap_token: midtransResponse.token,
      redirect_url: midtransResponse.redirect_url,
      order_id: order_id.trim(),
      transaction_id: transactionId,
      gross_amount: subtotal,
    });
  } catch (error) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Rollback error:', rollbackError.message);
      }
    }

    if (transactionId) {
      let failureClient;

      try {
        failureClient = await pool.connect();
        await failureClient.query('BEGIN');

        const transactionResult = await failureClient.query(
          `SELECT id, payment_id, payment_status
           FROM app.transactions
           WHERE id = $1
           FOR UPDATE`,
          [transactionId]
        );

        if (
          transactionResult.rows.length > 0 &&
          transactionResult.rows[0].payment_status === 'pending'
        ) {
          const itemsResult = await failureClient.query(
            `SELECT spare_part_id, SUM(quantity)::INTEGER AS quantity
             FROM app.transaction_items
             WHERE transaction_id = $1
               AND item_type = 'spare_part'
               AND spare_part_id IS NOT NULL
             GROUP BY spare_part_id`,
            [transactionId]
          );

          for (const item of itemsResult.rows) {
            const releaseResult = await failureClient.query(
              `UPDATE app.spare_parts
               SET reserved_stock = reserved_stock - $1,
                   updated_at = NOW()
               WHERE id = $2 AND reserved_stock >= $1
               RETURNING id`,
              [item.quantity, item.spare_part_id]
            );

            if (releaseResult.rowCount !== 1) {
              throw new Error('Gagal melepas reservasi stok pembayaran.');
            }
          }

          await failureClient.query(
            `UPDATE app.transactions
             SET payment_status = 'failed', updated_at = NOW()
             WHERE id = $1`,
            [transactionId]
          );

          await failureClient.query(
            `UPDATE app.payments
             SET transaction_status = 'failed', updated_at = NOW()
             WHERE id = $1`,
            [transactionResult.rows[0].payment_id]
          );
        }

        await failureClient.query('COMMIT');
      } catch (updateError) {
        if (failureClient) {
          await failureClient.query('ROLLBACK').catch(() => {});
        }
        console.error('Payment failure update:', updateError.message);
      } finally {
        if (failureClient) failureClient.release();
      }
    }

    console.error('Create payment error:', error.message);

    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Nomor pesanan sudah pernah digunakan.',
      });
    }

    return res.status(400).json({
      success: false,
      message: error.message || 'Gagal membuat pembayaran.',
    });
  } finally {
    if (client) client.release();
  }
};

const handlePaymentNotification = async (req, res) => {
  let client;

  try {
    // Verifikasi notifikasi langsung melalui Midtrans.
    const notification = await snap.transaction.notification(req.body);

    const orderId = notification.order_id;
    const paymentStatus = notification.transaction_status;
    const fraudStatus = notification.fraud_status;

    let newStatus = 'pending';

    if (
      paymentStatus === 'settlement' ||
      (paymentStatus === 'capture' && fraudStatus === 'accept')
    ) {
      newStatus = 'paid';
    } else if (
      paymentStatus === 'deny' ||
      paymentStatus === 'expire'
    ) {
      newStatus = 'failed';
    } else if (paymentStatus === 'cancel') {
      newStatus = 'cancelled';
    } else if (paymentStatus !== 'pending' && paymentStatus !== 'capture') {
      return res.status(200).json({ success: true });
    }

    client = await pool.connect();
    await client.query('BEGIN');

    const result = await client.query(
      `SELECT t.id, t.cashier_id, t.payment_status,
              p.id AS payment_id, p.gross_amount
       FROM app.transactions t
       JOIN app.payments p ON p.id = t.payment_id
       WHERE t.invoice_number = $1
       FOR UPDATE OF t, p`,
      [orderId]
    );

    if (!result.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Transaksi tidak ditemukan.',
      });
    }

    const transaction = result.rows[0];

    const notificationAmount = Number(notification.gross_amount);
    const databaseAmount = Number(transaction.gross_amount);

    if (
      !Number.isFinite(notificationAmount) ||
      !Number.isFinite(databaseAmount) ||
      Math.abs(notificationAmount - databaseAmount) > 0.001
    ) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Nominal pembayaran tidak sesuai.',
      });
    }

    if (transaction.payment_status === 'paid') {
      await client.query('COMMIT');
      return res.status(200).json({ success: true });
    }

    if (transaction.payment_status !== 'pending' && newStatus !== 'pending') {
      await client.query('COMMIT');
      return res.status(200).json({ success: true });
    }

    const itemsResult = await client.query(
      `SELECT spare_part_id, item_name, quantity
       FROM app.transaction_items
       WHERE transaction_id = $1
         AND item_type = 'spare_part'
         AND spare_part_id IS NOT NULL`,
      [transaction.id]
    );

    if (newStatus === 'paid') {
      for (const item of itemsResult.rows) {
        const updateResult = await client.query(
          `UPDATE app.spare_parts
           SET stock = stock - $1,
               reserved_stock = reserved_stock - $1,
               updated_at = NOW()
           WHERE id = $2
             AND is_active = TRUE
             AND stock >= $1
             AND reserved_stock >= $1
           RETURNING id`,
          [item.quantity, item.spare_part_id]
        );

        if (updateResult.rowCount !== 1) {
          throw new Error(
            'Stok atau reservasi ' + item.item_name + ' tidak valid saat pembayaran dikonfirmasi.'
          );
        }

        await client.query(
          `INSERT INTO app.stock_movements (
            spare_part_id, user_id, movement_type, quantity, notes
          )
          VALUES ($1, $2, 'out', $3, $4)`,
          [
            item.spare_part_id,
            transaction.cashier_id,
            item.quantity,
            'Penjualan ' + orderId,
          ]
        );
      }

      await client.query(
        `UPDATE app.transactions
         SET payment_status = 'paid', paid_at = NOW(), updated_at = NOW()
         WHERE id = $1`,
        [transaction.id]
      );
    } else if (newStatus === 'failed' || newStatus === 'cancelled') {
      for (const item of itemsResult.rows) {
        const releaseResult = await client.query(
          `UPDATE app.spare_parts
           SET reserved_stock = reserved_stock - $1,
               updated_at = NOW()
           WHERE id = $2
             AND reserved_stock >= $1
           RETURNING id`,
          [item.quantity, item.spare_part_id]
        );

        if (releaseResult.rowCount !== 1) {
          throw new Error(
            'Gagal melepas reservasi stok ' + item.item_name + '.'
          );
        }
      }

      await client.query(
        `UPDATE app.transactions
         SET payment_status = $1, updated_at = NOW()
         WHERE id = $2`,
        [newStatus, transaction.id]
      );
    }

    await client.query(
      `UPDATE app.payments
       SET transaction_status = $1, payment_type = $2, updated_at = NOW()
       WHERE id = $3`,
      [paymentStatus, notification.payment_type || null, transaction.payment_id]
    );

    await client.query('COMMIT');

    // Analisis AI dijalankan setelah pembayaran QRIS berhasil dikonfirmasi.
    if (newStatus === 'paid') {
      analyzeTransactionAnomaly(transaction.id).catch((error) => {
        console.error('Anomaly background error:', error.message);
      });
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Notification rollback:', rollbackError.message);
      }
    }

    console.error('Midtrans notification error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal memproses notifikasi pembayaran.',
    });
  } finally {
    if (client) client.release();
  }
};

const getPaymentStatus = async (req, res) => {
  let client;

  try {
    const orderId = req.params.order_id;

    // Ambil status terbaru langsung dari Midtrans.
    const midtrans = await snap.transaction.status(orderId);

    const paymentStatus = midtrans.transaction_status;
    const fraudStatus = midtrans.fraud_status;

    let newStatus = null;

    if (
      paymentStatus === 'settlement' ||
      (paymentStatus === 'capture' && fraudStatus === 'accept')
    ) {
      newStatus = 'paid';
    } else if (
      paymentStatus === 'deny' ||
      paymentStatus === 'expire'
    ) {
      newStatus = 'failed';
    } else if (paymentStatus === 'cancel') {
      newStatus = 'cancelled';
    } else if (paymentStatus === 'pending' || paymentStatus === 'capture') {
      newStatus = 'pending';
    }

    client = await pool.connect();
    await client.query('BEGIN');

    const result = await client.query(
      `SELECT t.id, t.invoice_number, t.cashier_id, t.payment_status,
              p.id AS payment_id, p.gross_amount
       FROM app.transactions t
       JOIN app.payments p ON p.id = t.payment_id
       WHERE t.invoice_number = $1
       FOR UPDATE OF t, p`,
      [orderId]
    );

    if (!result.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Transaksi tidak ditemukan.',
      });
    }

    const transaction = result.rows[0];

    const midtransAmount = Number(midtrans.gross_amount);
    const databaseAmount = Number(transaction.gross_amount);

    if (
      !Number.isFinite(midtransAmount) ||
      !Number.isFinite(databaseAmount) ||
      Math.abs(midtransAmount - databaseAmount) > 0.001
    ) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Nominal pembayaran tidak sesuai.',
      });
    }

    // Jangan memproses ulang transaksi yang sudah dibayar.
    if (
      transaction.payment_status === 'paid' ||
      !['pending'].includes(transaction.payment_status)
    ) {
      await client.query('COMMIT');
      return res.status(200).json({
        success: true,
        data: {
          invoice_number: orderId,
          payment_status: transaction.payment_status,
          transaction_status: paymentStatus,
        },
      });
    }

    const itemsResult = await client.query(
      `SELECT spare_part_id, item_name, quantity
       FROM app.transaction_items
       WHERE transaction_id = $1
         AND item_type = 'spare_part'
         AND spare_part_id IS NOT NULL`,
      [transaction.id]
    );

    if (newStatus === 'paid') {
      for (const item of itemsResult.rows) {
        const updateResult = await client.query(
          `UPDATE app.spare_parts
           SET stock = stock - $1,
               reserved_stock = reserved_stock - $1,
               updated_at = NOW()
           WHERE id = $2
             AND is_active = TRUE
             AND stock >= $1
             AND reserved_stock >= $1
           RETURNING id`,
          [item.quantity, item.spare_part_id]
        );

        if (updateResult.rowCount !== 1) {
          throw new Error(
            'Stok atau reservasi ' + item.item_name + ' tidak valid.'
          );
        }

        await client.query(
          `INSERT INTO app.stock_movements (
            spare_part_id, user_id, movement_type, quantity, notes
          )
          VALUES ($1, $2, 'out', $3, $4)`,
          [
            item.spare_part_id,
            transaction.cashier_id,
            item.quantity,
            'Penjualan ' + orderId,
          ]
        );
      }

      await client.query(
        `UPDATE app.transactions
         SET payment_status = 'paid',
             paid_at = NOW(),
             updated_at = NOW()
         WHERE id = $1`,
        [transaction.id]
      );
    } else if (newStatus === 'failed' || newStatus === 'cancelled') {
      for (const item of itemsResult.rows) {
        const releaseResult = await client.query(
          `UPDATE app.spare_parts
           SET reserved_stock = reserved_stock - $1,
               updated_at = NOW()
           WHERE id = $2
             AND reserved_stock >= $1
           RETURNING id`,
          [item.quantity, item.spare_part_id]
        );

        if (releaseResult.rowCount !== 1) {
          throw new Error(
            'Gagal melepas reservasi stok ' + item.item_name + '.'
          );
        }
      }

      await client.query(
        `UPDATE app.transactions
         SET payment_status = $1, updated_at = NOW()
         WHERE id = $2`,
        [newStatus, transaction.id]
      );
    }

    await client.query(
      `UPDATE app.payments
       SET transaction_status = $1,
           payment_type = $2,
           updated_at = NOW()
       WHERE id = $3`,
      [paymentStatus, midtrans.payment_type || null, transaction.payment_id]
    );

    await client.query('COMMIT');

    if (newStatus === 'paid') {
      analyzeTransactionAnomaly(transaction.id).catch((error) => {
        console.error('Anomaly background error:', error.message);
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        invoice_number: orderId,
        payment_status: newStatus || transaction.payment_status,
        transaction_status: paymentStatus,
      },
    });
  } catch (error) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Status rollback:', rollbackError.message);
      }
    }

    console.error('Get payment status error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal memeriksa status pembayaran.',
    });
  } finally {
    if (client) client.release();
  }
};

module.exports = {
  createPayment,
  handlePaymentNotification,
  getPaymentStatus,
};





