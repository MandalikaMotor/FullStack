const db = require('../config/postgres');
const { randomUUID } = require('crypto');

const importOcrTransaction = async (req, res) => {
  let connection;

  try {
    const {
      nota,
      tanggal,
      pelanggan,
      kendaraan,
      mekanik,
      metode,
      items,
      total,
    } = req.body || {};

    const validText = (value, max) =>
      typeof value === 'string' &&
      value.trim().length > 0 &&
      value.trim().length <= max;

    if (!validText(nota, 100)) {
      return res.status(400).json({
        success: false,
        message: 'Nomor nota asli tidak valid',
      });
    }

    // Tanggal hari ini berdasarkan WIB
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());

    const parsedDate = new Date(`${tanggal}T00:00:00Z`);

    if (
      typeof tanggal !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(tanggal) ||
      tanggal.startsWith('0000-') ||
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== tanggal ||
      tanggal > today
    ) {
      return res.status(400).json({
        success: false,
        message: 'Tanggal nota tidak valid',
      });
    }

    const optionalFields = [
      [pelanggan, 150],
      [kendaraan, 150],
      [mekanik, 100],
    ];

    if (
      optionalFields.some(
        ([value, max]) =>
          value != null &&
          (typeof value !== 'string' || value.length > max)
      )
    ) {
      return res.status(400).json({
        success: false,
        message: 'Data pelanggan atau kendaraan tidak valid',
      });
    }

    const paymentMethods = new Map([
      ['tunai', 'cash'],
      ['cash', 'cash'],
      ['qris', 'qris'],
      ['virtual account', 'virtual_account'],
      ['virtual_account', 'virtual_account'],
      ['va', 'virtual_account'],
    ]);

    const paymentMethod = paymentMethods.get(
      String(metode || '').trim().toLowerCase()
    );

    if (!paymentMethod) {
      return res.status(400).json({
        success: false,
        message: 'Metode pembayaran tidak valid',
      });
    }

    if (
      !Array.isArray(items) ||
      items.length === 0 ||
      items.length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: 'Daftar item nota tidak valid',
      });
    }

    const MAX_AMOUNT = 9999999999999;
    let subtotal = 0;
    const validatedItems = [];

    for (const item of items) {
      if (
        !item ||
        !['servis', 'part'].includes(item.type) ||
        !validText(item.nama, 150) ||
        !Number.isSafeInteger(item.qty) ||
        item.qty <= 0 ||
        item.qty > 2147483647 ||
        !Number.isSafeInteger(item.harga) ||
        item.harga < 0 ||
        item.harga > MAX_AMOUNT
      ) {
        return res.status(400).json({
          success: false,
          message: 'Data item nota tidak valid',
        });
      }

      const itemSubtotal = item.qty * item.harga;

      subtotal += itemSubtotal;

      if (
        !Number.isSafeInteger(subtotal) ||
        subtotal > MAX_AMOUNT
      ) {
        return res.status(400).json({
          success: false,
          message: 'Nominal transaksi melebihi batas',
        });
      }

      validatedItems.push({
        type:
          item.type === 'servis'
            ? 'manual_service'
            : 'ocr_spare_part',
        name: item.nama.trim(),
        quantity: item.qty,
        price: item.harga,
        subtotal: itemSubtotal,
      });
    }

    if (
      !Number.isSafeInteger(total) ||
      total !== subtotal ||
      total <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: 'Total nota tidak sesuai dengan jumlah item',
      });
    }

    connection = await db.connect();
    await connection.query('BEGIN');

    const invoiceNumber = `OCR-${randomUUID()}`;

    // Simpan transaksi historis tanpa mengurangi stok
    const result = await connection.query(
      `INSERT INTO app.transactions (
        invoice_number,
        cashier_id,
        source,
        original_invoice_number,
        original_invoice_date,
        customer_name,
        motorcycle,
        mechanic_name,
        subtotal,
        discount,
        total_amount,
        payment_method,
        payment_status,
        paid_at
      ) VALUES (
        $1, $2, 'ocr', $3, $4::DATE,
        $5, $6, $7, $8, 0, $8, $9,
        'paid',
        ($4::DATE::TIMESTAMP AT TIME ZONE 'Asia/Jakarta')
      )
      RETURNING id`,
      [
        invoiceNumber,
        req.user.id,
        nota.trim(),
        tanggal,
        pelanggan?.trim() || null,
        kendaraan?.trim() || null,
        mekanik?.trim() || null,
        subtotal,
        paymentMethod,
      ]
    );

    const transactionId = result.rows[0].id;

    // Simpan rincian hasil OCR
    for (const item of validatedItems) {
      await connection.query(
        `INSERT INTO app.transaction_items (
          transaction_id,
          item_type,
          item_name,
          quantity,
          unit_price,
          unit_cost,
          subtotal
        ) VALUES (
          $1, $2, $3, $4, $5, NULL, $6
        )`,
        [
          transactionId,
          item.type,
          item.name,
          item.quantity,
          item.price,
          item.subtotal,
        ]
      );
    }

    await connection.query('COMMIT');

    return res.status(201).json({
      success: true,
      message: 'Transaksi OCR berhasil disimpan',
      data: {
        id: transactionId,
        invoice_number: invoiceNumber,
        notaAsli: nota.trim(),
        tanggalNota: tanggal,
        pelanggan: pelanggan || null,
        kendaraan: kendaraan || null,
        mekanik: mekanik || null,
        metode,
        items,
        total: subtotal,
        sumber: 'OCR Foto Nota',
        payment_status: 'paid',
        skipStockDeduction: true,
      },
    });

  } catch (error) {
    if (connection) {
      try {
        await connection.query('ROLLBACK');

      } catch (rollbackError) {
        console.error(
          'OCR rollback error:',
          rollbackError.message
        );

        connection.release(true);
        connection = null;
      }
    }

    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Nomor nota sudah pernah disimpan',
      });
    }

    console.error('Import OCR error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal menyimpan transaksi OCR',
    });

  } finally {
    if (connection) {
      connection.release();
    }
  }
};

module.exports = {
  importOcrTransaction,
};