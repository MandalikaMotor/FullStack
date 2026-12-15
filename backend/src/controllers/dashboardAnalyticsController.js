const db = require('../config/postgres');

function isValidDate(value) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

const getDashboardAnalytics = async (req, res) => {
  try {
    const {
      start_date,
      end_date,
      group_by = 'day'
    } = req.query;

    if (
      !isValidDate(start_date) ||
      !isValidDate(end_date) ||
      start_date > end_date
    ) {
      return res.status(400).json({
        success: false,
        message: 'Rentang tanggal tidak valid'
      });
    }

    const formats = {
      hour: 'HH24',
      day: 'YYYY-MM-DD',
      month: 'YYYY-MM',
      year: 'YYYY'
    };

    if (!Object.hasOwn(formats, group_by)) {
      return res.status(400).json({
        success: false,
        message: 'Pengelompokan periode tidak valid'
      });
    }

    const params = [start_date, end_date];

    const paidFilter = `
      t.payment_status = 'paid'
      AND t.paid_at >= (
        $1::DATE::TIMESTAMP
        AT TIME ZONE 'Asia/Jakarta'
      )
      AND t.paid_at < (
        ($2::DATE + 1)::TIMESTAMP
        AT TIME ZONE 'Asia/Jakarta'
      )
    `;

    const invoiceFilter = `
      COALESCE(
        t.original_invoice_date,
        (t.created_at AT TIME ZONE 'Asia/Jakarta')::DATE
      ) BETWEEN $1::DATE AND $2::DATE
    `;

    const trendExpression = `
      TO_CHAR(
        t.paid_at AT TIME ZONE 'Asia/Jakarta',
        '${formats[group_by]}'
      )
    `;

    const hourFilter = group_by === 'hour'
      ? "AND t.source = 'pos'"
      : '';

    const [
      summaryResult,
      trendResult,
      paymentResult,
      topPartsResult,
      categoryResult,
      busyHoursResult,
      stockResult,
      recentResult
    ] = await Promise.all([

      // Ringkasan pendapatan dan transaksi
      db.query(`
        SELECT
          COUNT(*) AS total_transactions,
          COALESCE(SUM(t.total_amount), 0)
            AS total_revenue,
          COALESCE(AVG(t.total_amount), 0)
            AS average_transaction
        FROM app.transactions t
        WHERE ${paidFilter}
      `, params),

      // Tren pendapatan berdasarkan periode
      db.query(`
        SELECT
          ${trendExpression} AS label,
          SUM(t.total_amount) AS revenue
        FROM app.transactions t
        WHERE ${paidFilter}
        ${hourFilter}
        GROUP BY 1
        ORDER BY 1
      `, params),

      // Metode pembayaran
      db.query(`
        SELECT
          t.payment_method,
          COUNT(*) AS total_transactions,
          SUM(t.total_amount) AS revenue
        FROM app.transactions t
        WHERE ${paidFilter}
        GROUP BY t.payment_method
      `, params),

      // Lima suku cadang terlaris
      db.query(`
        SELECT
          COALESCE(sp.name, ti.item_name) AS name,
          SUM(ti.quantity) AS quantity
        FROM app.transaction_items ti
        JOIN app.transactions t
          ON t.id = ti.transaction_id
        LEFT JOIN app.spare_parts sp
          ON sp.id = ti.spare_part_id
        WHERE ${paidFilter}
          AND ti.item_type IN (
            'spare_part',
            'ocr_spare_part'
          )
        GROUP BY 1
        ORDER BY quantity DESC, name ASC
        LIMIT 5
      `, params),

      // Pendapatan per kategori
      db.query(`
        SELECT
          CASE
            WHEN ti.item_type IN (
              'service',
              'manual_service'
            )
            THEN 'Jasa Servis'
            ELSE COALESCE(
              sp.category,
              'Suku Cadang Lainnya'
            )
          END AS category,
          SUM(ti.subtotal) AS revenue
        FROM app.transaction_items ti
        JOIN app.transactions t
          ON t.id = ti.transaction_id
        LEFT JOIN app.spare_parts sp
          ON sp.id = ti.spare_part_id
        WHERE ${paidFilter}
        GROUP BY 1
        ORDER BY revenue DESC
      `, params),

      // Jam ramai dari transaksi POS
      db.query(`
        SELECT
          TO_CHAR(
            t.created_at AT TIME ZONE 'Asia/Jakarta',
            'HH24'
          ) AS hour,
          COUNT(*) AS total_transactions
        FROM app.transactions t
        WHERE ${invoiceFilter}
          AND t.source = 'pos'
          AND t.payment_status = 'paid'
        GROUP BY 1
        ORDER BY 1
      `, params),

      // Kondisi stok terkini
      db.query(`
        SELECT
          id,
          sku AS kode,
          name AS nama,
          category AS kategori,
          stock - reserved_stock AS stok,
          minimum_stock AS "minStok"
        FROM app.spare_parts
        WHERE is_active = TRUE
          AND stock - reserved_stock <= minimum_stock
        ORDER BY stok ASC, nama ASC
      `),

      // Transaksi terbaru dalam periode
      db.query(`
        SELECT
          t.id,
          COALESCE(
            t.original_invoice_number,
            t.invoice_number
          ) AS invoice_number,
          t.source,
          t.original_invoice_date,
          t.created_at,
          t.customer_name,
          t.payment_method,
          t.payment_status,
          t.total_amount,
          u.name AS cashier_name
        FROM app.transactions t
        LEFT JOIN app.users u
          ON u.id = t.cashier_id
        WHERE ${invoiceFilter}
        ORDER BY
          COALESCE(
            t.original_invoice_date::TIMESTAMP,
            t.created_at AT TIME ZONE 'Asia/Jakarta'
          ) DESC,
          t.id DESC
        LIMIT 10
      `, params)

    ]);

    const summary = summaryResult.rows[0];

    return res.status(200).json({
      success: true,
      data: {
        period: {
          start_date,
          end_date,
          group_by
        },

        summary: {
          total_transactions:
            Number(summary.total_transactions),

          total_revenue:
            Number(summary.total_revenue),

          average_transaction:
            Number(summary.average_transaction),

          low_stock_count:
            stockResult.rows.length
        },

        revenue_trend: trendResult.rows.map(row => ({
          label: row.label,
          revenue: Number(row.revenue)
        })),

        payment_methods: paymentResult.rows.map(row => ({
          payment_method: row.payment_method,
          total_transactions:
            Number(row.total_transactions),
          revenue: Number(row.revenue)
        })),

        top_spareparts: topPartsResult.rows.map(row => ({
          name: row.name,
          quantity: Number(row.quantity)
        })),

        category_revenue: categoryResult.rows.map(row => ({
          category: row.category,
          revenue: Number(row.revenue)
        })),

        busy_hours: busyHoursResult.rows.map(row => ({
          hour: row.hour,
          total_transactions:
            Number(row.total_transactions)
        })),

        low_stock: stockResult.rows,

        recent_transactions: recentResult.rows.map(row => ({
          ...row,
          total_amount: Number(row.total_amount)
        }))
      }
    });

  } catch (error) {
    console.error(
      'Dashboard analytics error:',
      error.message
    );

    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil analitik dashboard'
    });
  }
};

module.exports = {
  getDashboardAnalytics
};