const db = require('../config/postgres');

const getDashboard = async (req, res) => {
  try {
    const isKasir = req.user.role === 'kasir';

    const accessCondition = isKasir
      ? 'AND t.cashier_id = $1'
      : '';

    const params = isKasir ? [req.user.id] : [];

    // Tanggal berdasarkan zona waktu WIB
    const todayWib = `
      (NOW() AT TIME ZONE 'Asia/Jakarta')::DATE
    `;

    const paidDateWib = `
      (t.paid_at AT TIME ZONE 'Asia/Jakarta')::DATE
    `;

    // Ringkasan transaksi berhasil
    const { rows: summaryRows } = await db.query(`
      SELECT
        COUNT(*) AS total_transactions,

        COALESCE(
          SUM(t.total_amount), 0
        ) AS total_revenue,

        COALESCE(SUM(
          CASE
            WHEN ${paidDateWib} = ${todayWib}
            THEN t.total_amount
            ELSE 0
          END
        ), 0) AS today_revenue,

        COUNT(
          CASE
            WHEN ${paidDateWib} = ${todayWib}
            THEN 1
          END
        ) AS today_transactions

      FROM app.transactions t
      WHERE t.payment_status = 'paid'
      ${accessCondition}
    `, params);

    // Ringkasan metode pembayaran
    const { rows: paymentRows } = await db.query(`
      SELECT
        t.payment_method,
        COUNT(*) AS total_transactions,
        SUM(t.total_amount) AS total_revenue

      FROM app.transactions t
      WHERE t.payment_status = 'paid'
      ${accessCondition}

      GROUP BY t.payment_method
    `, params);

    // Pendapatan servis dan penjualan spare part
    const { rows: itemRows } = await db.query(`
      SELECT
        COALESCE(SUM(
          CASE
            WHEN ti.item_type IN (
              'spare_part',
              'ocr_spare_part'
            )
            THEN ti.subtotal
            ELSE 0
          END
        ), 0) AS spare_part_revenue,

        COALESCE(SUM(
          CASE
            WHEN ti.item_type IN (
              'service',
              'manual_service'
            )
            THEN ti.subtotal
            ELSE 0
          END
        ), 0) AS service_revenue

      FROM app.transaction_items ti
      JOIN app.transactions t
        ON ti.transaction_id = t.id

      WHERE t.payment_status = 'paid'
      ${accessCondition}
    `, params);

    // Stok spare part menipis
    const { rows: lowStock } = await db.query(`
      SELECT
        id,
        sku AS kode,
        name AS nama,
        stock AS stok,
        reserved_stock AS "stokReservasi",
        (stock - reserved_stock) AS "stokTersedia",
        minimum_stock AS "minStok"

      FROM app.spare_parts

      WHERE is_active = TRUE
        AND (stock - reserved_stock) <= minimum_stock

      ORDER BY (stock - reserved_stock) ASC
    `);

    // Grafik pendapatan tujuh hari terakhir
    const { rows: revenueTrend } = await db.query(`
      SELECT
        TO_CHAR(
          t.paid_at AT TIME ZONE 'Asia/Jakarta',
          'YYYY-MM-DD'
        ) AS date,

        COUNT(*) AS total_transactions,
        SUM(t.total_amount) AS total_revenue

      FROM app.transactions t

      WHERE t.payment_status = 'paid'

        AND t.paid_at >= (
          (${todayWib} - 6)::TIMESTAMP
          AT TIME ZONE 'Asia/Jakarta'
        )

        AND t.paid_at < (
          (${todayWib} + 1)::TIMESTAMP
          AT TIME ZONE 'Asia/Jakarta'
        )

        ${accessCondition}

      GROUP BY TO_CHAR(
        t.paid_at AT TIME ZONE 'Asia/Jakarta',
        'YYYY-MM-DD'
      )

      ORDER BY date ASC
    `, params);

    // Lima transaksi terbaru
    const { rows: recentTransactions } = await db.query(`
      SELECT
        t.id,
        t.invoice_number,
        t.source,
        t.original_invoice_number,

        TO_CHAR(
          t.original_invoice_date,
          'YYYY-MM-DD'
        ) AS original_invoice_date,

        t.customer_name,
        t.total_amount,
        t.payment_method,
        t.payment_status,
        t.created_at

      FROM app.transactions t

      WHERE 1 = 1
      ${accessCondition}

      ORDER BY
        COALESCE(
          t.original_invoice_date::TIMESTAMP,
          t.created_at AT TIME ZONE 'Asia/Jakarta'
        ) DESC,
        t.id DESC

      LIMIT 5
    `, params);

    const summary = summaryRows[0];
    const items = itemRows[0];

    return res.status(200).json({
      success: true,
      data: {
        summary: {
          total_transactions:
            Number(summary.total_transactions),

          total_revenue:
            Number(summary.total_revenue),

          today_revenue:
            Number(summary.today_revenue),

          today_transactions:
            Number(summary.today_transactions),

          spare_part_revenue:
            Number(items.spare_part_revenue),

          service_revenue:
            Number(items.service_revenue),

          low_stock_count:
            lowStock.length
        },

        payment_methods: paymentRows.map(row => ({
          payment_method: row.payment_method,

          total_transactions:
            Number(row.total_transactions),

          total_revenue:
            Number(row.total_revenue)
        })),

        low_stock: lowStock,

        revenue_trend: revenueTrend.map(row => ({
          date: row.date,

          total_transactions:
            Number(row.total_transactions),

          total_revenue:
            Number(row.total_revenue)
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