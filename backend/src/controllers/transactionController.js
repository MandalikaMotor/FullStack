const db = require('../config/db');
const { randomUUID } = require('crypto');
const { createSnapPayment } = require('../services/midtransService');

const MAX_AMOUNT = 9999999999999;

const createTransaction = async (req, res) => {
  const {
    items,
    payment_method,
    cash_received,
    customer_name,
    customer_phone,
    motorcycle,
    license_plate,
    mechanic_name
  } = req.body || {};

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Item transaksi tidak boleh kosong'
    });
  }

  const supportedMethods = [
    'cash',
    'qris',
    'virtual_account'
  ];

  if (!supportedMethods.includes(payment_method)) {
    return res.status(400).json({
      success: false,
      message: 'Metode pembayaran tidak didukung'
    });
  }

  const isCash = payment_method === 'cash';

  if (
    isCash &&
    (
      !Number.isSafeInteger(cash_received) ||
      cash_received <= 0 ||
      cash_received > MAX_AMOUNT
    )
  ) {
    return res.status(400).json({
      success: false,
      message: 'Nominal uang tunai tidak valid'
    });
  }

  const optionalFields = [
    [customer_name, 150],
    [customer_phone, 20],
    [motorcycle, 150],
    [license_plate, 20],
    [mechanic_name, 100]
  ];

  for (const [value, maxLength] of optionalFields) {
    if (
      value !== undefined &&
      value !== null &&
      (
        typeof value !== 'string' ||
        value.trim().length > maxLength
      )
    ) {
      return res.status(400).json({
        success: false,
        message: 'Data pelanggan, kendaraan, atau mekanik tidak valid'
      });
    }
  }

  const normalize = (value) => value?.trim() || null;

  const transactionError = (message, status = 400) => {
    const error = new Error(message);
    error.status = status;
    return error;
  };

  const validId = (id) =>
    Number.isSafeInteger(id) &&
    id > 0 &&
    id <= 2147483647;

  let connection;
  let committed = false;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    let subtotal = 0;

    const processedItems = [];
    const partQuantities = new Map();
    const lockedParts = new Map();

    // Validasi jumlah item dan kebutuhan stok
    for (const item of items) {
      if (
        !item ||
        !Number.isSafeInteger(item.quantity) ||
        item.quantity <= 0 ||
        item.quantity > 2147483647
      ) {
        throw transactionError('Jumlah item tidak valid');
      }

      if (item.item_type === 'spare_part') {
        if (!validId(item.spare_part_id)) {
          throw transactionError('ID suku cadang tidak valid');
        }

        const quantity =
          (partQuantities.get(item.spare_part_id) || 0) +
          item.quantity;

        if (quantity > 2147483647) {
          throw transactionError(
            'Jumlah suku cadang melebihi batas'
          );
        }

        partQuantities.set(item.spare_part_id, quantity);
      }
    }

    // Kunci stok suku cadang
    const partIds = [...partQuantities.keys()]
      .sort((a, b) => a - b);

    for (const partId of partIds) {
      const [parts] = await connection.execute(
        `SELECT id, name, purchase_price,
                selling_price, stock, reserved_stock
         FROM spare_parts
         WHERE id = ? AND is_active = TRUE
         FOR UPDATE`,
        [partId]
      );

      if (parts.length === 0) {
        throw transactionError(
          'Suku cadang tidak ditemukan atau tidak aktif',
          404
        );
      }

      const part = parts[0];

      if (
        (part.stock - part.reserved_stock) <
        partQuantities.get(partId)
      ) {
        throw transactionError(
          `Stok ${part.name} tidak mencukupi`,
          409
        );
      }

      lockedParts.set(partId, part);
    }

    // Proses setiap item transaksi
    for (const item of items) {
      let itemName;
      let unitPrice;
      let unitCost = null;
      let serviceId = null;
      let sparePartId = null;

      if (item.item_type === 'service') {
        if (!validId(item.service_id)) {
          throw transactionError(
            'ID layanan servis tidak valid'
          );
        }

        const [services] = await connection.execute(
          `SELECT id, name, price
           FROM services
           WHERE id = ? AND is_active = TRUE`,
          [item.service_id]
        );

        if (services.length === 0) {
          throw transactionError(
            'Layanan servis tidak ditemukan atau tidak aktif',
            404
          );
        }

        const service = services[0];

        serviceId = service.id;
        itemName = service.name;
        unitPrice = Number(service.price);

      } else if (item.item_type === 'manual_service') {
        if (
          typeof item.item_name !== 'string' ||
          item.item_name.trim().length === 0 ||
          item.item_name.trim().length > 150 ||
          !Number.isSafeInteger(item.unit_price) ||
          item.unit_price <= 0
        ) {
          throw transactionError(
            'Data servis manual tidak valid'
          );
        }

        itemName = item.item_name.trim();
        unitPrice = item.unit_price;

      } else if (item.item_type === 'spare_part') {
        const part = lockedParts.get(item.spare_part_id);

        sparePartId = part.id;
        itemName = part.name;
        unitPrice = Number(part.selling_price);
        unitCost = Number(part.purchase_price);

        if (
          !Number.isSafeInteger(unitCost) ||
          unitCost < 0 ||
          unitCost > MAX_AMOUNT
        ) {
          throw transactionError('Harga modal tidak valid');
        }

      } else {
        throw transactionError(
          'Jenis item transaksi tidak didukung'
        );
      }

      if (
        !Number.isSafeInteger(unitPrice) ||
        unitPrice < 0 ||
        unitPrice > MAX_AMOUNT
      ) {
        throw transactionError('Harga item tidak valid');
      }

      const itemSubtotal = item.quantity * unitPrice;

      subtotal += itemSubtotal;

      if (
        !Number.isSafeInteger(subtotal) ||
        subtotal > MAX_AMOUNT
      ) {
        throw transactionError(
          'Total transaksi melebihi batas'
        );
      }

      processedItems.push({
        item_type: item.item_type,
        service_id: serviceId,
        spare_part_id: sparePartId,
        item_name: itemName,
        quantity: item.quantity,
        unit_price: unitPrice,
        unit_cost: unitCost,
        subtotal: itemSubtotal
      });
    }

    const total_amount = subtotal;

    if (total_amount <= 0) {
      throw transactionError(
        'Total transaksi harus lebih dari nol'
      );
    }

    if (isCash && cash_received < total_amount) {
      throw transactionError('Uang tunai tidak mencukupi');
    }

    const change_amount = isCash
      ? cash_received - total_amount
      : null;

    const invoice_number = `MM-${randomUUID()}`;

    const paymentStatus = isCash
      ? 'paid'
      : 'pending';

    let paymentId = null;
    let orderId = null;

    // Siapkan pembayaran digital di database
    if (!isCash) {
      orderId = invoice_number;

      const [paymentResult] = await connection.execute(
        `INSERT INTO payments (
          order_id,
          gross_amount,
          transaction_status
        ) VALUES (?, ?, ?)`,
        [
          orderId,
          total_amount,
          'pending'
        ]
      );

      paymentId = paymentResult.insertId;
    }

    // Simpan transaksi utama
    const [result] = await connection.execute(
      `INSERT INTO transactions (
        invoice_number,
        cashier_id,
        customer_name,
        customer_phone,
        motorcycle,
        license_plate,
        mechanic_name,
        subtotal,
        discount,
        total_amount,
        payment_method,
        payment_status,
        cash_received,
        change_amount,
        payment_id,
        paid_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?,
        CASE WHEN ? = 'paid' THEN NOW() ELSE NULL END
      )`,
      [
        invoice_number,
        req.user.id,
        normalize(customer_name),
        normalize(customer_phone),
        normalize(motorcycle),
        normalize(license_plate)?.toUpperCase() || null,
        normalize(mechanic_name),
        subtotal,
        0,
        total_amount,
        payment_method,
        paymentStatus,
        isCash ? cash_received : null,
        change_amount,
        paymentId,
        paymentStatus
      ]
    );

    const transactionId = result.insertId;

    // Simpan rincian transaksi
    for (const item of processedItems) {
      await connection.execute(
        `INSERT INTO transaction_items (
          transaction_id,
          item_type,
          service_id,
          spare_part_id,
          item_name,
          quantity,
          unit_price,
          unit_cost,
          subtotal
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          transactionId,
          item.item_type,
          item.service_id,
          item.spare_part_id,
          item.item_name,
          item.quantity,
          item.unit_price,
          item.unit_cost,
          item.subtotal
        ]
      );
    }

    // Kelola stok berdasarkan metode pembayaran
    for (const partId of partIds) {
      const quantity = partQuantities.get(partId);

      if (isCash) {
        // Pembayaran tunai langsung mengurangi stok
        const [stockResult] = await connection.execute(
          `UPDATE spare_parts
           SET stock = stock - ?
           WHERE id = ?
             AND (stock - reserved_stock) >= ?
             AND is_active = TRUE`,
          [quantity, partId, quantity]
        );

        if (stockResult.affectedRows !== 1) {
          throw transactionError(
            'Stok suku cadang tidak mencukupi',
            409
          );
        }

        await connection.execute(
          `INSERT INTO stock_movements (
            spare_part_id,
            user_id,
            movement_type,
            quantity,
            notes
          ) VALUES (?, ?, ?, ?, ?)`,
          [
            partId,
            req.user.id,
            'out',
            quantity,
            `Penjualan ${invoice_number}`
          ]
        );

      } else {
        // Pembayaran digital hanya mereservasi stok
        const [stockResult] = await connection.execute(
          `UPDATE spare_parts
           SET reserved_stock = reserved_stock + ?
           WHERE id = ?
             AND (stock - reserved_stock) >= ?
             AND is_active = TRUE`,
          [quantity, partId, quantity]
        );

        if (stockResult.affectedRows !== 1) {
          throw transactionError(
            'Stok suku cadang tidak mencukupi',
            409
          );
        }
      }
    }

    // Simpan seluruh transaksi database
    await connection.commit();
    committed = true;

    // Lepaskan koneksi sebelum menghubungi Midtrans
    connection.release();
    connection = null;

    const responseItems = processedItems.map(
      ({ unit_cost, ...item }) => item
    );

    const responseData = {
      id: transactionId,
      invoice_number,
      customer_name: normalize(customer_name),
      customer_phone: normalize(customer_phone),
      motorcycle: normalize(motorcycle),
      license_plate:
        normalize(license_plate)?.toUpperCase() || null,
      mechanic_name: normalize(mechanic_name),
      items: responseItems,
      subtotal,
      total_amount,
      payment_method,
      payment_status: paymentStatus,
      cash_received: isCash ? cash_received : null,
      change_amount
    };

    // Respons transaksi tunai
    if (isCash) {
      return res.status(201).json({
        success: true,
        message: 'Transaksi tunai berhasil disimpan',
        data: responseData
      });
    }

    // Membuat pembayaran digital melalui Midtrans
    try {
      const snapPayment = await createSnapPayment({
        orderId,
        grossAmount: total_amount,
        paymentMethod: payment_method
      });

      if (
        !snapPayment.token ||
        !snapPayment.redirect_url
      ) {
        throw new Error('Respons Midtrans tidak lengkap');
      }

      // Simpan token dan URL pembayaran
      await db.execute(
        `UPDATE payments
         SET snap_token = ?,
             redirect_url = ?
         WHERE id = ?`,
        [
          snapPayment.token,
          snapPayment.redirect_url,
          paymentId
        ]
      );

      return res.status(201).json({
        success: true,
        message: 'Transaksi digital berhasil dibuat',
        data: {
          ...responseData,
          payment_id: paymentId,
          order_id: orderId,
          token: snapPayment.token,
          redirect_url: snapPayment.redirect_url
        }
      });

    } catch (paymentError) {
      console.error(
        'Create Midtrans payment error:',
        paymentError.message
      );

      // Pertahankan reservasi karena status Midtrans
      // belum dapat dipastikan
      return res.status(202).json({
        success: true,
        message:
          'Transaksi tersimpan, tetapi pembayaran belum siap. Jangan membuat transaksi baru sebelum status diperiksa.',
        payment_ready: false,
        data: {
          ...responseData,
          payment_id: paymentId,
          order_id: orderId,
          token: null,
          redirect_url: null
        }
      });
    }

  } catch (error) {
    if (connection && !committed) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error(
          'Rollback error:',
          rollbackError.message
        );
      }
    }

    if ([400, 404, 409].includes(error.status)) {
      return res.status(error.status).json({
        success: false,
        message: error.message
      });
    }

    console.error(
      'Create transaction error:',
      error.message
    );

    return res.status(500).json({
      success: false,
      message: 'Gagal memproses transaksi'
    });

  } finally {
    if (connection) {
      connection.release();
    }
  }
};

module.exports = {
  createTransaction
};