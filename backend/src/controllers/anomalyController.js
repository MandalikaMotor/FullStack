const db = require('../config/postgres');

const {
  explainTransactionAnomaly
} = require('../services/anomalyDetectionService');

const validId = (value) => {
  const id = Number(value);

  return Number.isSafeInteger(id) &&
    id > 0 &&
    id <= 2147483647;
};

// Mengambil daftar hasil deteksi anomali
const getAnomalies = async (req, res) => {
  const days = Number(req.query.days || 7);

  if (![7, 14, 30].includes(days)) {
    return res.status(400).json({
      success: false,
      message: 'Periode harus 7, 14, atau 30 hari'
    });
  }

  try {
    const { rows } = await db.query(
      `SELECT
         a.id,
         a.transaction_id,
         a.is_anomaly,
         a.score,
         a.threshold,
         a.flag_rugi,
         a.trigger_factors,
         a.model_name,
         a.explanation,
         a.explanation_source,
         a.fallback_code,
         a.fallback_message,
         a.review_status,
         a.reviewed_at,
         a.created_at AS detected_at,
         t.invoice_number,
         t.total_amount,
         t.payment_method,
         t.payment_status,
         t.created_at AS transaction_date,
         a.request_payload->>'expected_amount'
           AS expected_amount,
         a.request_payload->>'received_amount'
           AS received_amount,
         u.name AS cashier_name
       FROM app.transaction_anomalies a
       JOIN app.transactions t
         ON t.id = a.transaction_id
       JOIN app.users u
         ON u.id = t.cashier_id
       WHERE a.is_anomaly = TRUE
         AND t.created_at >= (
           DATE_TRUNC(
             'day',
             NOW() AT TIME ZONE 'Asia/Jakarta'
           ) - ($1::INTEGER - 1) * INTERVAL '1 day'
         ) AT TIME ZONE 'Asia/Jakarta'
       ORDER BY t.created_at DESC, a.id DESC`,
      [days]
    );

    const summaryResult = await db.query(
      `SELECT
         COUNT(*)::INTEGER AS total_transactions,
         COUNT(a.id)::INTEGER AS analyzed_transactions,
         COUNT(*) FILTER (
           WHERE a.is_anomaly = TRUE
         )::INTEGER AS total_anomalies,
         COUNT(*) FILTER (
           WHERE a.is_anomaly = TRUE
             AND a.review_status = 'pending'
         )::INTEGER AS pending_anomalies,
         COUNT(*) FILTER (
           WHERE a.is_anomaly = TRUE
             AND a.review_status <> 'pending'
         )::INTEGER AS reviewed_anomalies
       FROM app.transactions t
       LEFT JOIN app.transaction_anomalies a
         ON a.transaction_id = t.id
       WHERE t.payment_status = 'paid'
         AND t.created_at >= (
           DATE_TRUNC(
             'day',
             NOW() AT TIME ZONE 'Asia/Jakarta'
           ) - ($1::INTEGER - 1) * INTERVAL '1 day'
         ) AT TIME ZONE 'Asia/Jakarta'`,
      [days]
    );

    const trendResult = await db.query(
      `WITH dates AS (
         SELECT GENERATE_SERIES(
           CURRENT_DATE - ($1::INTEGER - 1),
           CURRENT_DATE,
           INTERVAL '1 day'
         )::DATE AS day
       ),
       counts AS (
         SELECT
           (t.created_at AT TIME ZONE
             'Asia/Jakarta')::DATE AS day,
           COUNT(*)::INTEGER AS total
         FROM app.transaction_anomalies a
         JOIN app.transactions t
           ON t.id = a.transaction_id
         WHERE a.is_anomaly = TRUE
         GROUP BY 1
       )
       SELECT
         TO_CHAR(d.day, 'YYYY-MM-DD') AS date,
         COALESCE(c.total, 0) AS total
       FROM dates d
       LEFT JOIN counts c ON c.day = d.day
       ORDER BY d.day`,
      [days]
    );

    const anomalies = rows.map((row) => ({
      ...row,
      total_amount: Number(row.total_amount),
      expected_amount: row.expected_amount === null
        ? null
        : Number(row.expected_amount),
      received_amount: row.received_amount === null
        ? null
        : Number(row.received_amount)
    }));

    return res.json({
      success: true,
      data: {
        anomalies,
        summary: summaryResult.rows[0],
        trend: trendResult.rows
      }
    });

  } catch (error) {
    console.error(
      'Get anomalies error:',
      error.message
    );

    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data anomali'
    });
  }
};

// Meminta dan menyimpan penjelasan hasil deteksi AI
const requestAnalysis = async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: 'ID anomali tidak valid'
    });
  }

  try {
    const { rows } = await db.query(
      `SELECT
         id,
         request_payload,
         is_anomaly,
         score,
         threshold,
         model_name
       FROM app.transaction_anomalies
       WHERE id = $1
         AND is_anomaly = TRUE`,
      [Number(req.params.id)]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Data anomali tidak ditemukan'
      });
    }

    const anomaly = rows[0];

    const analysis = await explainTransactionAnomaly(
      anomaly.request_payload
    );

    if (
      !analysis ||
      typeof analysis.penjelasan !== 'string' ||
      !analysis.penjelasan.trim()
    ) {
      return res.status(503).json({
        success: false,
        message: 'Penjelasan AI belum tersedia'
      });
    }

    // Memastikan penjelasan sesuai dengan hasil deteksi
    if (
      analysis.no_nota !== anomaly.request_payload.no_nota ||
      analysis.is_anomaly !== true ||
      analysis.model !== anomaly.model_name ||
      !Number.isFinite(analysis.skor) ||
      !Number.isFinite(analysis.threshold) ||
      Math.abs(analysis.skor - anomaly.score) > 0.0001 ||
      Math.abs(analysis.threshold - anomaly.threshold) > 0.0001
    ) {
      return res.status(502).json({
        success: false,
        message: 'Penjelasan AI tidak sesuai dengan hasil deteksi tersimpan'
      });
    }

    const explanation = analysis.penjelasan.trim();

    const explanationSource =
      typeof analysis.sumber_penjelasan === 'string'
        ? analysis.sumber_penjelasan
        : null;

    const fallbackCode =
      typeof analysis.kode_fallback === 'string'
        ? analysis.kode_fallback
        : null;

    const fallbackMessage =
      typeof analysis.pesan_fallback === 'string'
        ? analysis.pesan_fallback
        : null;

    // Menyimpan penjelasan AI ke Supabase
    const savedResult = await db.query(
      `UPDATE app.transaction_anomalies
       SET explanation = $1,
           explanation_source = $2,
           fallback_code = $3,
           fallback_message = $4,
           updated_at = NOW()
       WHERE id = $5
         AND is_anomaly = TRUE
       RETURNING
         id,
         explanation,
         explanation_source,
         fallback_code,
         fallback_message,
         review_status`,
      [
        explanation,
        explanationSource,
        fallbackCode,
        fallbackMessage,
        anomaly.id
      ]
    );

    if (savedResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Data anomali tidak ditemukan'
      });
    }

    const saved = savedResult.rows[0];

    const reviewNote =
      saved.review_status === 'valid'
        ? 'Ditandai sebagai bukan anomali oleh Owner.'
        : saved.review_status === 'confirmed'
          ? 'Dikonfirmasi sebagai anomali oleh Owner.'
          : '';

    const displayExplanation = [
      explanation,
      fallbackMessage,
      reviewNote
    ].filter(Boolean).join('\n\n');

    return res.json({
      success: true,
      message: 'Penjelasan AI berhasil disimpan',
      data: {
        analysis: {
          ...analysis,
          penjelasan: displayExplanation
        },
        saved
      }
    });

  } catch (error) {
    console.error(
      'Anomaly analysis error:',
      error.message
    );

    return res.status(503).json({
      success: false,
      message: 'Gagal memperoleh atau menyimpan penjelasan AI'
    });
  }
};

// Menyimpan keputusan pemeriksaan owner
const reviewAnomaly = async (req, res) => {
  const { decision } = req.body || {};

  if (!validId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: 'ID anomali tidak valid'
    });
  }

  if (!['valid', 'confirmed'].includes(decision)) {
    return res.status(400).json({
      success: false,
      message: 'Keputusan pemeriksaan tidak valid'
    });
  }

  try {
    const { rows } = await db.query(
      `UPDATE app.transaction_anomalies
       SET review_status = $1,
           reviewed_by = $2,
           reviewed_at = NOW()
       WHERE id = $3
         AND is_anomaly = TRUE
         AND review_status = 'pending'
       RETURNING
         id,
         transaction_id,
         review_status,
         reviewed_by,
         reviewed_at`,
      [
        decision,
        req.user.id,
        Number(req.params.id)
      ]
    );

    if (rows.length === 0) {
      return res.status(409).json({
        success: false,
        message:
          'Anomali tidak ditemukan atau sudah diperiksa'
      });
    }

    return res.json({
      success: true,
      message: 'Hasil pemeriksaan berhasil disimpan',
      data: rows[0]
    });

  } catch (error) {
    console.error(
      'Review anomaly error:',
      error.message
    );

    return res.status(500).json({
      success: false,
      message: 'Gagal menyimpan hasil pemeriksaan'
    });
  }
};

module.exports = {
  getAnomalies,
  requestAnalysis,
  reviewAnomaly
};