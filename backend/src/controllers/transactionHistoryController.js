const db = require('../config/db');

// Menampilkan daftar riwayat transaksi
const getTransactionHistory = async (req, res) => {
  try {
    const {
      start_date,
      end_date,
      payment_method,
      payment_status,
      search
    } = req.query;

    const conditions = [];
    const params = [];

    // Kasir hanya melihat transaksi miliknya
    if (req.user.role === 'kasir') {
      conditions.push('t.cashier_id = ?');
      params.push(req.user.id);
    }

    // Filter tanggal awal
    if (start_date) {
      conditions.push('COALESCE(t.original_invoice_date, t.created_at) >= ?');
      params.push(start_date);
    }

    // Filter tanggal akhir
    if (end_date) {
      conditions.push(
        'COALESCE(t.original_invoice_date, t.created_at) < DATE_ADD(?, INTERVAL 1 DAY)'
      );
      params.push(end_date);
    }

    // Filter metode pembayaran
    if (payment_method) {
      const methods = [
        'cash',
        'qris',
        'virtual_account'
      ];

      if (!methods.includes(payment_method)) {
        return res.status(400).json({
          success: false,
          message: 'Metode pembayaran tidak valid'
        });
      }

      conditions.push('t.payment_method = ?');
      params.push(payment_method);
    }

    // Filter status pembayaran
    if (payment_status) {
      const statuses = [
        'pending',
        'paid',
        'failed',
        'cancelled'
      ];

      if (!statuses.includes(payment_status)) {
        return res.status(400).json({
          success: false,
          message: 'Status pembayaran tidak valid'
        });
      }

      conditions.push('t.payment_status = ?');
      params.push(payment_status);
    }

    // Pencarian transaksi
    if (search) {
      conditions.push(`
        (
          t.invoice_number LIKE ?
          OR t.original_invoice_number LIKE ?
          OR t.customer_name LIKE ?
          OR t.license_plate LIKE ?
          OR t.motorcycle LIKE ?
        )
      `);

      const keyword = `%${search}%`;

      params.push(keyword, keyword, keyword, keyword, keyword);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    const [transactions] = await db.execute(
      `SELECT
        t.id,
        t.invoice_number,
        t.source,
        t.original_invoice_number,
        DATE_FORMAT(t.original_invoice_date, '%Y-%m-%d') AS original_invoice_date,
        t.customer_name,
        t.customer_phone,
        t.motorcycle,
        t.license_plate,
        t.mechanic_name,
        u.name AS cashier_name,
        t.subtotal,
        t.discount,
        t.total_amount,
        t.payment_method,
        t.payment_status,
        t.cash_received,
        t.change_amount,
        t.paid_at,
        t.created_at
      FROM transactions t
      JOIN users u ON t.cashier_id = u.id
      ${whereClause}
      ORDER BY COALESCE(t.original_invoice_date, t.created_at) DESC, t.id DESC`,
      params
    );

    const data = transactions.map(transaction => ({
      ...transaction,
      subtotal: Number(transaction.subtotal),
      discount: Number(transaction.discount),
      total_amount: Number(transaction.total_amount),
      cash_received: transaction.cash_received === null
        ? null
        : Number(transaction.cash_received),
      change_amount: transaction.change_amount === null
        ? null
        : Number(transaction.change_amount)
    }));

    return res.status(200).json({
      success: true,
      total: data.length,
      data
    });

  } catch (error) {
    console.error(
      'Transaction history error:',
      error.message
    );

    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil riwayat transaksi'
    });
  }
};

// Menampilkan detail transaksi
const getTransactionDetail = async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (
      !Number.isSafeInteger(id) ||
      id <= 0 ||
      id > 2147483647
    ) {
      return res.status(400).json({
        success: false,
        message: 'ID transaksi tidak valid'
      });
    }

    const params = [id];

    let accessCondition = '';

    if (req.user.role === 'kasir') {
      accessCondition = 'AND t.cashier_id = ?';
      params.push(req.user.id);
    }

    const [transactions] = await db.execute(
      `SELECT
        t.*, DATE_FORMAT(t.original_invoice_date, '%Y-%m-%d') AS original_invoice_date,
        u.name AS cashier_name,
        p.order_id,
        p.payment_type,
        p.transaction_status AS midtrans_status
      FROM transactions t
      JOIN users u ON t.cashier_id = u.id
      LEFT JOIN payments p ON t.payment_id = p.id
      WHERE t.id = ?
      ${accessCondition}`,
      params
    );

    if (transactions.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Transaksi tidak ditemukan'
      });
    }

    const transaction = transactions[0];

    const [items] = await db.execute(
      `SELECT
        id,
        item_type,
        service_id,
        spare_part_id,
        item_name,
        quantity,
        unit_price,
        subtotal
      FROM transaction_items
      WHERE transaction_id = ?
      ORDER BY id ASC`,
      [id]
    );

    return res.status(200).json({
      success: true,
      data: {
        ...transaction,
        subtotal: Number(transaction.subtotal),
        discount: Number(transaction.discount),
        total_amount: Number(transaction.total_amount),
        cash_received: transaction.cash_received === null
          ? null
          : Number(transaction.cash_received),
        change_amount: transaction.change_amount === null
          ? null
          : Number(transaction.change_amount),
        items: items.map(item => ({
          ...item,
          unit_price: Number(item.unit_price),
          subtotal: Number(item.subtotal)
        }))
      }
    });

  } catch (error) {
    console.error(
      'Transaction detail error:',
      error.message
    );

    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil detail transaksi'
    });
  }
};

module.exports = {
  getTransactionHistory,
  getTransactionDetail
};