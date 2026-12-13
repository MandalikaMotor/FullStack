
const db = require('../config/db');

const getDashboard = async (req, res) => {
  try {
    const isKasir = req.user.role === 'kasir';

    const accessCondition = isKasir
      ? 'AND t.cashier_id = ?'
      : '';

    const params = isKasir ? [req.user.id] : [];

    // Ringkasan transaksi berhasil
    const [summaryRows] = await db.execute(`
      SELECT
        COUNT(*) AS total_transactions,
        COALESCE(SUM(t.total_amount), 0) AS total_revenue,
        COALESCE(SUM(
          CASE
            WHEN DATE(t.paid_at) = CURDATE()
            THEN t.total_amount
            ELSE 0
          END
        ), 0) AS today_revenue,
        COUNT(
          CASE
            WHEN DATE(t.paid_at) = CURDATE()
            THEN 1
          END
        ) AS today_transactions
      FROM transactions t
      WHERE t.payment_status = 'paid'
      ${accessCondition}
    `, params);

    // Ringkasan metode pembayaran
    const [paymentRows] = await db.execute(`
      SELECT
        t.payment_method,
        COUNT(*) AS total_transactions,
        SUM(t.total_amount) AS total_revenue
      FROM transactions t
      WHERE t.payment_status = 'paid'
      ${accessCondition}
      GROUP BY t.payment_method
    `, params);

    // Pendapatan servis dan penjualan spare part
    const [itemRows] = await db.execute(`
      SELECT
        COALESCE(SUM(
          CASE
            WHEN ti.item_type IN ('spare_part', 'ocr_spare_part')
            THEN ti.subtotal
            ELSE 0
          END
        ), 0) AS spare_part_revenue,
        COALESCE(SUM(
          CASE
            WHEN ti.item_type IN ('service', 'manual_service')
            THEN ti.subtotal
            ELSE 0
          END
        ), 0) AS service_revenue
      FROM transaction_items ti
      JOIN transactions t ON ti.transaction_id = t.id
      WHERE t.payment_status = 'paid'
      ${accessCondition}
    `, params);

    // Stok spare part menipis
    const [lowStock] = await db.execute(`
      SELECT
        id,
        sku AS kode,
        name AS nama,
        stock AS stok,
        reserved_stock AS stokReservasi,
        (stock - reserved_stock) AS stokTersedia,
        minimum_stock AS minStok
      FROM spare_parts
      WHERE is_active = TRUE
        AND (stock - reserved_stock) <= minimum_stock
      ORDER BY (stock - reserved_stock) ASC
    `);

    // Grafik pendapatan tujuh hari terakhir
    const [revenueTrend] = await db.execute(`
      SELECT
        DATE_FORMAT(t.paid_at, '%Y-%m-%d') AS date,
        COUNT(*) AS total_transactions,
        SUM(t.total_amount) AS total_revenue
      FROM transactions t
      WHERE t.payment_status = 'paid'
        AND t.paid_at >= CURDATE() - INTERVAL 6 DAY
        AND t.paid_at < CURDATE() + INTERVAL 1 DAY
        ${accessCondition}
      GROUP BY DATE_FORMAT(t.paid_at, '%Y-%m-%d')
      ORDER BY date ASC
    `, params);

    // Lima transaksi terbaru
    const [recentTransactions] = await db.execute(`
      SELECT
        t.id,
        t.invoice_number,
        t.source,
        t.original_invoice_number,
        DATE_FORMAT(t.original_invoice_date, '%Y-%m-%d') AS original_invoice_date,
        t.customer_name,
        t.total_amount,
        t.payment_method,
        t.payment_status,
        t.created_at
      FROM transactions t
      WHERE 1 = 1
      ${accessCondition}
      ORDER BY COALESCE(t.original_invoice_date, t.created_at) DESC, t.id DESC
      LIMIT 5
    `, params);

    const summary = summaryRows[0];
    const items = itemRows[0];

    return res.status(200).json({
      success: true,
      data: {
        summary: {
          total_transactions: Number(summary.total_transactions),
          total_revenue: Number(summary.total_revenue),
          today_revenue: Number(summary.today_revenue),
          today_transactions: Number(summary.today_transactions),
          spare_part_revenue: Number(items.spare_part_revenue),
          service_revenue: Number(items.service_revenue),
          low_stock_count: lowStock.length
        },

        payment_methods: paymentRows.map(row => ({
          payment_method: row.payment_method,
          total_transactions: Number(row.total_transactions),
          total_revenue: Number(row.total_revenue)
        })),

        low_stock: lowStock,

        revenue_trend: revenueTrend.map(row => ({
          date: row.date,
          total_transactions: Number(row.total_transactions),
          total_revenue: Number(row.total_revenue)
        })),

        recent_transactions: recentTransactions.map(row => ({
          ...row,
          total_amount: Number(row.total_amount)
        }))
      }
    });

  } catch (error) {
    console.error('Dashboard error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data dashboard'
    });
  }
};

module.exports = {
  getDashboard
};
