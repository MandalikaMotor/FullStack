const db = require('../config/postgres');

// Validasi format tanggal
const isValidDate = (value) => {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value &&
    value.slice(0, 4) !== '0000';
};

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

    if (
      (start_date !== undefined && !isValidDate(start_date)) ||
      (end_date !== undefined && !isValidDate(end_date))
    ) {
      return res.status(400).json({
        success: false,
        message: 'Format tanggal harus YYYY-MM-DD'
      });
    }

    if (start_date && end_date && start_date > end_date) {
      return res.status(400).json({
        success: false,
        message: 'Tanggal awal tidak boleh melebihi tanggal akhir'
      });
    }

    const conditions = [];
    const params = [];

    const addParam = (value) => {
      params.push(value);
      return `$${params.length}`;
    };

    // Gunakan waktu WIB untuk transaksi Mandalika Motor
    const transactionDate = `
      COALESCE(
        t.original_invoice_date,
        (t.created_at AT TIME ZONE 'Asia/Jakarta')::DATE
      )
    `;

    // Kasir hanya melihat transaksi miliknya
    if (req.user.role === 'kasir') {
      conditions.push(
        `t.cashier_id = ${addParam(req.user.id)}`
      );
    }

    // Filter tanggal awal
    if (start_date) {
      conditions.push(
        `${transactionDate} >= ${addParam(start_date)}::DATE`
      );
    }

    // Filter tanggal akhir
    if (end_date) {
      conditions.push(
        `${transactionDate} <= ${addParam(end_date)}::DATE`
      );
    }

    // Filter metode pembayaran
    if (payment_method) {
      const methods = [
        'cash',
        'qris',
        'virtual_account',
        'transfer'
      ];

      if (!methods.includes(payment_method)) {
        return res.status(400).json({
          success: false,
          message: 'Metode pembayaran tidak valid'
        });
      }

      conditions.push(
        `t.payment_method = ${addParam(payment_method)}`
      );
    }

    // Filter status pembayaran
    if (payment_status) {
      const statuses = [
        'pending',
        'needs_review',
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

      conditions.push(
        `t.payment_status = ${addParam(payment_status)}`
      );
    }

    // Pencarian transaksi
    if (search !== undefined) {
      if (
        typeof search !== 'string' ||
        search.length > 200
      ) {
        return res.status(400).json({
          success: false,
          message: 'Kata kunci pencarian tidak valid'
        });
      }

      if (search.trim()) {
        const keyword = addParam(`%${search.trim()}%`);

        conditions.push(`
          (
            t.invoice_number ILIKE ${keyword}
            OR t.original_invoice_number ILIKE ${keyword}
            OR t.customer_name ILIKE ${keyword}
            OR t.license_plate ILIKE ${keyword}
            OR t.motorcycle ILIKE ${keyword}
          )
        `);
      }
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    const { rows: transactions } = await db.query(
      `SELECT
        t.id,
        t.invoice_number,
        t.source,
        t.original_invoice_number,
        TO_CHAR(
          t.original_invoice_date,
          'YYYY-MM-DD'
        ) AS original_invoice_date,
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
      FROM app.transactions t
      LEFT JOIN app.users u ON t.cashier_id = u.id
      ${whereClause}
      ORDER BY
        COALESCE(
          t.original_invoice_date::TIMESTAMP,
          t.created_at AT TIME ZONE 'Asia/Jakarta'
        ) DESC,
        t.id DESC`,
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
      accessCondition = 'AND t.cashier_id = $2';
      params.push(req.user.id);
    }

    const { rows: transactions } = await db.query(
      `SELECT
        t.*,
        TO_CHAR(
          t.original_invoice_date,
          'YYYY-MM-DD'
        ) AS original_invoice_date,
        u.name AS cashier_name,
        p.order_id,
        p.payment_type,
        p.transaction_status AS midtrans_status
      FROM app.transactions t
      LEFT JOIN app.users u ON t.cashier_id = u.id
      LEFT JOIN app.payments p ON t.payment_id = p.id
      WHERE t.id = $1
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

    const { rows: items } = await db.query(
      `SELECT
        id,
        item_type,
        service_id,
        spare_part_id,
        item_name,
        quantity,
        unit_price,
        subtotal
      FROM app.transaction_items
      WHERE transaction_id = $1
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