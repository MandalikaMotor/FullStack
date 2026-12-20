const pool = require('../config/postgres');
const { analyzeTransactionAnomaly } = require('./anomalyController');

const createTransaction = async (req, res) => {
  const {
    nota,
    pelanggan,
    noHp,
    motor,
    platNomor,
    items,
    metode,
    tunai,
  } = req.body;

  if (
    !nota ||
    typeof nota !== 'string' ||
    !Array.isArray(items) ||
    items.length === 0 ||
    metode !== 'Tunai'
  ) {
    return res.status(400).json({
      success: false,
      message: 'Data transaksi tidak valid.',
    });
  }

  const cashierId = Number(req.user?.id);
  const cashReceived = Number(tunai);

  if (
    !Number.isInteger(cashierId) ||
    cashierId <= 0 ||
    !Number.isSafeInteger(cashReceived) ||
    cashReceived < 0
  ) {
    return res.status(400).json({
      success: false,
      message: 'Data kasir atau pembayaran tunai tidak valid.',
    });
  }

  let client;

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
          `SELECT id, sku, name, purchase_price, selling_price,
                  stock, reserved_stock
           FROM app.spare_parts
           WHERE id = $1 AND is_active = TRUE
           FOR UPDATE`,
          [partId]
        );

        if (result.rows.length === 0) {
          throw new Error('Sparepart tidak ditemukan atau tidak aktif.');
        }

        const part = result.rows[0];
        const availableStock =
          Number(part.stock) - Number(part.reserved_stock);

        if (availableStock < quantity) {
          throw new Error(
            `Stok ${part.name} tidak mencukupi. Stok tersedia: ${availableStock}.`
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
          sku: part.sku,
          name: part.name,
          quantity,
          unitPrice,
          unitCost,
          subtotal: itemSubtotal,
        });

        subtotal += itemSubtotal;
      } else if (item.type === 'servis') {
        const name =
          typeof item.nama === 'string' ? item.nama.trim() : '';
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
        throw new Error('Total transaksi melebihi batas yang didukung.');
      }
    }

    if (cashReceived < subtotal) {
      throw new Error('Uang tunai yang diterima belum mencukupi.');
    }

    const changeAmount = cashReceived - subtotal;

    const transactionResult = await client.query(
      `INSERT INTO app.transactions (
        invoice_number,
        cashier_id,
        source,
        customer_name,
        customer_phone,
        motorcycle,
        license_plate,
        subtotal,
        discount,
        total_amount,
        payment_method,
        payment_status,
        cash_received,
        change_amount,
        paid_at
      )
      VALUES (
        $1, $2, 'pos', $3, $4, $5, $6,
        $7, 0, $7, 'cash', 'paid', $8, $9, NOW()
      )
      RETURNING id, invoice_number, total_amount, payment_status, created_at`,
      [
        nota.trim(),
        cashierId,
        pelanggan || 'Pelanggan Umum',
        noHp || null,
        motor || null,
        platNomor || null,
        subtotal,
        cashReceived,
        changeAmount,
      ]
    );

    const transaction = transactionResult.rows[0];

    for (const item of preparedItems) {
      await client.query(
        `INSERT INTO app.transaction_items (
          transaction_id,
          item_type,
          spare_part_id,
          item_name,
          quantity,
          unit_price,
          unit_cost,
          subtotal
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          transaction.id,
          item.type,
          item.sparePartId || null,
          item.name,
          item.quantity,
          item.unitPrice,
          item.unitCost,
          item.subtotal,
        ]
      );

      if (item.type === 'spare_part') {
        const updateResult = await client.query(
          `UPDATE app.spare_parts
           SET stock = stock - $1,
               updated_at = NOW()
           WHERE id = $2
             AND is_active = TRUE
             AND stock - reserved_stock >= $1
           RETURNING id`,
          [item.quantity, item.sparePartId]
        );

        if (updateResult.rowCount !== 1) {
          throw new Error(
            `Gagal memperbarui stok ${item.name}.`
          );
        }

        await client.query(
          `INSERT INTO app.stock_movements (
            spare_part_id,
            user_id,
            movement_type,
            quantity,
            notes
          )
          VALUES ($1, $2, 'out', $3, $4)`,
          [
            item.sparePartId,
            cashierId,
            item.quantity,
            `Penjualan ${nota.trim()}`,
          ]
        );
      }
    }

    await client.query('COMMIT');

    // Analisis AI berjalan terpisah agar transaksi tidak terhambat.
    analyzeTransactionAnomaly(transaction.id).catch((error) => {
      console.error('Anomaly background error:', error.message);
    });

    return res.status(201).json({
      success: true,
      message: 'Transaksi tunai berhasil disimpan.',
      data: {
        id: transaction.id,
        nota: transaction.invoice_number,
        subtotal,
        total: subtotal,
        tunai: cashReceived,
        kembalian: changeAmount,
        status: transaction.payment_status,
        created_at: transaction.created_at,
      },
    });
  } catch (error) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Rollback error:', rollbackError.message);
      }
    }

    console.error('Create transaction error:', error.message);

    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Nomor nota sudah pernah digunakan.',
      });
    }

    return res.status(400).json({
      success: false,
      message: error.message || 'Gagal menyimpan transaksi.',
    });
  } finally {
    if (client) client.release();
  }
};

const getTransactions = async (req, res) => {
  try {
    const isOwner = req.user?.role === 'owner';

    const result = await pool.query(
      `SELECT
        t.id,
        t.invoice_number,
        t.customer_name,
        t.customer_phone,
        t.motorcycle,
        t.license_plate,
        t.total_amount,
        t.payment_method,
        t.payment_status,
        t.cash_received,
        t.created_at,
        u.name AS cashier_name,
        COALESCE(
          json_agg(
            json_build_object(
              'deskripsi', ti.item_name,
              'qty', ti.quantity,
              'harga', ti.unit_price,
              'subtotal', ti.subtotal,
              'item_type', ti.item_type
            ) ORDER BY ti.id
          ) FILTER (WHERE ti.id IS NOT NULL),
          '[]'::json
        ) AS items
      FROM app.transactions t
      LEFT JOIN app.users u ON u.id = t.cashier_id
      LEFT JOIN app.transaction_items ti
        ON ti.transaction_id = t.id
      WHERE (
        $1::boolean = TRUE
        OR (
          t.created_at >= CURRENT_DATE
          AND t.created_at < CURRENT_DATE + INTERVAL '1 day'
        )
      )
      GROUP BY t.id, u.name
      ORDER BY t.created_at DESC`,
      [isOwner]
    );

    const transactions = result.rows.map((row) => ({
      id: row.invoice_number,
      fullId: row.invoice_number,
     isoDate: row.created_at,
tanggalIso: row.created_at,
tanggal: new Date(row.created_at).toLocaleDateString('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Jakarta',
}),
waktu: new Date(row.created_at).toLocaleTimeString('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Jakarta',
}),
      pelanggan: row.customer_name || 'Pelanggan Umum',
      noHp: row.customer_phone || '-',
      kendaraan: row.motorcycle || 'Motor',
      platNomor: row.license_plate || '-',
      kasir: row.cashier_name || '-',
      metode: {
        cash: 'Tunai',
        qris: 'QRIS',
        virtual_account: 'Virtual Account',
      }[row.payment_method] || row.payment_method,
      total: Number(row.total_amount),
      tunaiDiterima: Number(row.cash_received || 0),
      status: {
        paid: 'Lunas',
        pending: 'Menunggu',
        failed: 'Gagal',
        cancelled: 'Dibatalkan',
      }[row.payment_status] || row.payment_status,
      items: row.items,
    }));

    return res.status(200).json({
      success: true,
      data: transactions,
    });
  } catch (error) {
    console.error('Get transactions error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil riwayat transaksi.',
    });
  }
};

module.exports = { createTransaction, getTransactions };



