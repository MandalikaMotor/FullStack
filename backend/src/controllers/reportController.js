const db = require('../config/postgres');

const isValidDate = (value) => {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    value.startsWith('0000-')
  ) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value;
};

const getFinancialReport = async (req, res) => {
  try {
    const { start_date, end_date } = req.query;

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

    const conditions = [
      "t.payment_status = 'paid'"
    ];

    const params = [];

    const addParam = (value) => {
      params.push(value);
      return `$${params.length}`;
    };

    if (req.user.role === 'kasir') {
      conditions.push(
        `t.cashier_id = ${addParam(req.user.id)}`
      );
    }

    if (start_date) {
      const startParam = addParam(start_date);

      conditions.push(`
        t.paid_at >= (
          ${startParam}::DATE::TIMESTAMP
          AT TIME ZONE 'Asia/Jakarta'
        )
      `);
    }

    if (end_date) {
      const endParam = addParam(end_date);

      conditions.push(`
        t.paid_at < (
          (${endParam}::DATE + 1)::TIMESTAMP
          AT TIME ZONE 'Asia/Jakarta'
        )
      `);
    }

    const whereClause = `
      WHERE ${conditions.join(' AND ')}
    `;

    // Ringkasan transaksi lunas
    const { rows: summaryRows } = await db.query(`
      SELECT
        COUNT(*) AS total_transactions,
        COALESCE(SUM(t.subtotal), 0) AS gross_revenue,
        COALESCE(SUM(t.discount), 0) AS total_discount,
        COALESCE(SUM(t.total_amount), 0) AS total_revenue,
        COALESCE(AVG(t.total_amount), 0) AS average_transaction,
        COALESCE(MAX(t.total_amount), 0) AS highest_transaction

      FROM app.transactions t

      ${whereClause}
    `, params);

    
// Pendapatan berdasarkan kategori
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
    ), 0) AS service_revenue,

    COALESCE(SUM(
      CASE
        WHEN ti.item_type IN (
          'spare_part',
          'ocr_spare_part'
        )
        THEN ti.quantity
        ELSE 0
      END
    ), 0) AS spare_parts_sold,

    COALESCE(SUM(
      CASE
        WHEN ti.item_type IN (
          'service',
          'manual_service'
        )
        THEN ti.quantity
        ELSE 0
      END
    ), 0) AS services_sold,

    COALESCE(
      SUM(ti.subtotal) FILTER (
        WHERE ti.item_type IN ('service', 'manual_service')
      ) /
      NULLIF(
        COUNT(DISTINCT t.id) FILTER (
          WHERE ti.item_type IN ('service', 'manual_service')
        ), 0
      ),
      0
    ) AS average_service_transaction,

    COALESCE(
      SUM(ti.subtotal) FILTER (
        WHERE ti.item_type IN ('spare_part', 'ocr_spare_part')
      ) /
      NULLIF(
        COUNT(DISTINCT t.id) FILTER (
          WHERE ti.item_type IN ('spare_part', 'ocr_spare_part')
        ), 0
      ),
      0
    ) AS average_spare_part_transaction

  FROM app.transaction_items ti

  JOIN app.transactions t
    ON ti.transaction_id = t.id

  ${whereClause}
`, params);


    // Rekap metode pembayaran
    const { rows: paymentRows } = await db.query(`
      SELECT
        t.payment_method,
        COUNT(*) AS total_transactions,
        SUM(t.total_amount) AS total_revenue

      FROM app.transactions t

      ${whereClause}

      GROUP BY t.payment_method
    `, params);

    // Pendapatan per jam khusus transaksi POS
    // OCR tidak memiliki jam pembayaran yang pasti
    const { rows: hourlyRows } = await db.query(`
      SELECT
        TO_CHAR(
          t.paid_at AT TIME ZONE 'Asia/Jakarta',
          'HH24'
        ) AS hour,

        COUNT(*) AS total_transactions,
        SUM(t.total_amount) AS total_revenue

      FROM app.transactions t

      ${whereClause}

      AND t.source = 'pos'

      GROUP BY 1
      ORDER BY 1 ASC
    `, params);

    // Pendapatan harian
    const { rows: dailyRows } = await db.query(`
      SELECT
        TO_CHAR(
          t.paid_at AT TIME ZONE 'Asia/Jakarta',
          'YYYY-MM-DD'
        ) AS date,

        COUNT(*) AS total_transactions,
        SUM(t.total_amount) AS total_revenue

      FROM app.transactions t

      ${whereClause}

      GROUP BY 1
      ORDER BY 1 ASC
    `, params);

    // Pendapatan bulanan
    const { rows: monthlyRows } = await db.query(`
      SELECT
        TO_CHAR(
          t.paid_at AT TIME ZONE 'Asia/Jakarta',
          'YYYY-MM'
        ) AS month,

        COUNT(*) AS total_transactions,
        SUM(t.total_amount) AS total_revenue

      FROM app.transactions t

      ${whereClause}

      GROUP BY 1
      ORDER BY 1 ASC
    `, params);

    // Filter seluruh nota berdasarkan tanggal transaksi
    const noteConditions = ['1 = 1'];
    const noteParams = [];

    const addNoteParam = (value) => {
      noteParams.push(value);
      return `$${noteParams.length}`;
    };

    const invoiceDate = `
      COALESCE(
        t.original_invoice_date,
        (t.created_at AT TIME ZONE 'Asia/Jakarta')::DATE
      )
    `;

    if (req.user.role === 'kasir') {
      noteConditions.push(
        `t.cashier_id = ${addNoteParam(req.user.id)}`
      );
    }

    if (start_date) {
      noteConditions.push(`
        ${invoiceDate} >= ${addNoteParam(start_date)}::DATE
      `);
    }

    if (end_date) {
      noteConditions.push(`
        ${invoiceDate} <= ${addNoteParam(end_date)}::DATE
      `);
    }

    const noteWhereClause = `
      WHERE ${noteConditions.join(' AND ')}
    `;

    // Ringkasan status seluruh nota
    const { rows: statusRows } = await db.query(`
      SELECT
        t.payment_status,
        COUNT(*) AS total_transactions,
        COALESCE(SUM(t.total_amount), 0) AS total_amount

      FROM app.transactions t

      ${noteWhereClause}

      GROUP BY t.payment_status
    `, noteParams);

    const transactionStatus = {
      paid: {
        total_transactions: 0,
        total_amount: 0
      },
      pending: {
        total_transactions: 0,
        total_amount: 0
      },
      cancelled: {
        total_transactions: 0,
        total_amount: 0
      },
      failed: {
        total_transactions: 0,
        total_amount: 0
      }
    };

    statusRows.forEach(row => {
      transactionStatus[row.payment_status] = {
        total_transactions: Number(row.total_transactions),
        total_amount: Number(row.total_amount)
      };
    });

    // Kolom rincian transaksi untuk laporan
    const transactionColumns = `
      t.id,
      t.invoice_number,
      t.source,
      t.original_invoice_number,

      TO_CHAR(
        t.original_invoice_date,
        'YYYY-MM-DD'
      ) AS original_invoice_date,

      t.customer_name,
      t.motorcycle,
      t.license_plate,
      t.mechanic_name,
      t.payment_method,
      t.payment_status,
      t.total_amount,
      t.created_at,
      t.paid_at,

      COALESCE(
        (
          SELECT STRING_AGG(
            ti.item_name,
            ', ' ORDER BY ti.id
          )
          FROM app.transaction_items ti
          WHERE ti.transaction_id = t.id
        ),
        ''
      ) AS item_description
    `;

    // Daftar nota seluruh status
    const { rows: transactionRows } = await db.query(`
      SELECT ${transactionColumns}

      FROM app.transactions t

      ${noteWhereClause}

      ORDER BY
        COALESCE(
          t.original_invoice_date::TIMESTAMP,
          t.created_at AT TIME ZONE 'Asia/Jakarta'
        ) DESC,
        t.id DESC
    `, noteParams);

    // Peringkat transaksi lunas berdasarkan nominal
    const { rows: highestRows } = await db.query(`
      SELECT ${transactionColumns}

      FROM app.transactions t

      ${whereClause}

      ORDER BY t.total_amount DESC, t.id DESC

      LIMIT 10
    `, params);

    const mapTransaction = (row) => ({
      ...row,
      total_amount: Number(row.total_amount)
    });

    const summary = summaryRows[0];
    const items = itemRows[0];

    const report = {
      period: {
        start_date: start_date || null,
        end_date: end_date || null
      },

      summary: {
        total_transactions:
          Number(summary.total_transactions),

        total_notes: transactionRows.length,

        gross_revenue:
          Number(summary.gross_revenue),

        total_discount:
          Number(summary.total_discount),

        total_revenue:
          Number(summary.total_revenue),

        average_transaction:
          Number(summary.average_transaction),

        highest_transaction:
          Number(summary.highest_transaction),

        spare_part_revenue:
  Number(items.spare_part_revenue),

service_revenue:
  Number(items.service_revenue),

average_service_transaction:
  Number(items.average_service_transaction),

average_spare_part_transaction:
  Number(items.average_spare_part_transaction),

        spare_parts_sold:
          Number(items.spare_parts_sold),

        services_sold:
          Number(items.services_sold)
      },

      transaction_status: transactionStatus,

      transactions:
        transactionRows.map(mapTransaction),

      highest_transactions:
        highestRows.map(mapTransaction),

      payment_methods: paymentRows.map(row => ({
        payment_method: row.payment_method,
        total_transactions: Number(row.total_transactions),
        total_revenue: Number(row.total_revenue)
      })),

      hourly_report: hourlyRows.map(row => ({
        hour: row.hour,
        total_transactions: Number(row.total_transactions),
        total_revenue: Number(row.total_revenue)
      })),

      daily_report: dailyRows.map(row => ({
        date: row.date,
        total_transactions: Number(row.total_transactions),
        total_revenue: Number(row.total_revenue)
      })),

      monthly_report: monthlyRows.map(row => ({
        month: row.month,
        total_transactions: Number(row.total_transactions),
        total_revenue: Number(row.total_revenue)
      })),

      service_classification: {
        available: false,
        message: 'Klasifikasi servis ringan dan besar belum tersedia'
      }
    };

    // Informasi HPP khusus owner
    if (req.user.role === 'owner') {
      const { rows: costRows } = await db.query(`
        SELECT
          COALESCE(SUM(
            CASE
              WHEN ti.item_type IN (
                'spare_part',
                'ocr_spare_part'
              )
              THEN ti.quantity * ti.unit_cost
              ELSE 0
            END
          ), 0) AS spare_part_cost,

          COUNT(
            CASE
              WHEN ti.item_type IN (
                'spare_part',
                'ocr_spare_part'
              )
              AND ti.unit_cost IS NULL
              THEN 1
            END
          ) AS missing_cost_count

        FROM app.transaction_items ti

        JOIN app.transactions t
          ON ti.transaction_id = t.id

        ${whereClause}
      `, params);

      const cost = costRows[0];

      const costComplete =
        Number(cost.missing_cost_count) === 0;

      const sparePartCost = costComplete
        ? Number(cost.spare_part_cost)
        : null;

      report.financial = {
        spare_part_cost: sparePartCost,

        spare_part_gross_profit_before_discount:
          costComplete
            ? Number(items.spare_part_revenue) -
              sparePartCost
            : null,

        spare_part_cost_complete: costComplete,

        net_profit: null,

        note: 'HPP historis OCR mungkin belum tersedia. Laba bersih belum dapat dihitung karena biaya servis dan biaya operasional belum lengkap.'
      };
    }

    return res.status(200).json({
      success: true,
      data: report
    });

  } catch (error) {
    console.error(
      'Financial report error:',
      error.message
    );

    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil laporan keuangan'
    });
  }
};

module.exports = {
  getFinancialReport
};