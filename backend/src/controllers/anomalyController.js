const pool = require('../config/postgres');

const AI_URL = process.env.ANOMALY_SERVICE_URL;
const AI_API_KEY = process.env.ANOMALY_API_KEY;

async function callAnomalyAI(endpoint, payload, timeout = 20000) {
  if (!AI_URL) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    const headers = { 'Content-Type': 'application/json' };

    if (AI_API_KEY) headers['X-API-Key'] = AI_API_KEY;

    const response = await fetch(`${AI_URL}${endpoint}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('Anomaly AI error:', data);
      return null;
    }

    return data;
  } catch (error) {
    console.error('Anomaly AI unavailable:', error.message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Dipanggil setelah transaksi berhasil COMMIT.
async function analyzeTransactionAnomaly(transactionId) {
  try {
    const result = await pool.query(
      `SELECT
         t.id, t.invoice_number, t.total_amount,
         t.cash_received, t.payment_method, t.created_at,
         ti.quantity, ti.unit_price,
         sp.sku, sp.selling_price, sp.purchase_price
       FROM app.transactions t
       JOIN app.transaction_items ti ON ti.transaction_id = t.id
       JOIN app.spare_parts sp ON sp.id = ti.spare_part_id
       WHERE t.id = $1
         AND ti.item_type = 'spare_part'`,
      [transactionId]
    );

    if (!result.rows.length) {
      console.log('Anomaly AI dilewati: tidak ada sparepart katalog.');
      return null;
    }

    const first = result.rows[0];
    const jam = new Date(first.created_at).toLocaleTimeString('en-GB', {
      timeZone: 'Asia/Jakarta',
      hour12: false,
    });

    const payload = {
      no_nota: first.invoice_number,
      jam,
      metode_bayar: {
        cash: 'Tunai',
        qris: 'QRIS',
        transfer: 'Transfer',
        virtual_account: 'Transfer',
      }[first.payment_method] || 'Tunai',
      total: Number(first.total_amount),
      expected_amount: Number(first.total_amount),
      received_amount: first.payment_method === 'cash' ? Number(first.cash_received || 0) : Number(first.total_amount),
      items: result.rows.map((row) => ({
        kode_part: row.sku,
        jumlah: Number(row.quantity),
        harga_satuan: Number(row.unit_price),
        harga_jual: Number(row.selling_price),
        harga_beli: Number(row.purchase_price),
        is_jasa: false,
      })),
    };

    const prediction = await callAnomalyAI('/predict-anomaly', payload);

    if (!prediction) return null;

    await pool.query(
      `INSERT INTO app.transaction_anomalies (
         transaction_id, request_payload, is_anomaly,
         score, threshold, flag_rugi, trigger_factors, model_name
       )
       VALUES ($1, $2::jsonb, $3, $4, $5, $6, $7::jsonb, $8)
       ON CONFLICT (transaction_id) DO UPDATE SET
         request_payload = EXCLUDED.request_payload,
         is_anomaly = EXCLUDED.is_anomaly,
         score = EXCLUDED.score,
         threshold = EXCLUDED.threshold,
         flag_rugi = EXCLUDED.flag_rugi,
         trigger_factors = EXCLUDED.trigger_factors,
         model_name = EXCLUDED.model_name,
         updated_at = NOW()`,
      [
        transactionId,
        JSON.stringify(payload),
        Boolean(prediction.is_anomaly),
        Number(prediction.skor || 0),
        Number(prediction.threshold || 0),
        Boolean(prediction.flag_rugi),
        JSON.stringify(prediction.faktor_pemicu || []),
        prediction.model || 'Isolation Forest',
      ]
    );

    return prediction;
  } catch (error) {
    console.error('Anomaly analysis error:', error.message);
    return null;
  }
}

async function getAnomalies(req, res) {
  try {
    const period = Number(req.query.period || 30);
    const days = [7, 14, 30].includes(period) ? period : 30;

    const result = await pool.query(
      `SELECT
         a.id, a.transaction_id, a.is_anomaly, a.score,
         a.threshold, a.flag_rugi, a.trigger_factors,
         a.model_name, a.explanation, a.explanation_source,
         a.review_status, a.created_at,
         t.invoice_number, t.total_amount, t.customer_name,
         t.cash_received, t.payment_method, u.name AS cashier_name
       FROM app.transaction_anomalies a
       JOIN app.transactions t ON t.id = a.transaction_id
       LEFT JOIN app.users u ON u.id = t.cashier_id
       WHERE a.is_anomaly = TRUE
         AND a.created_at >= NOW() - ($1 * INTERVAL '1 day')
       ORDER BY a.created_at DESC`,
      [days]
    );

    const anomalies = result.rows.map((row) => {
      const date = new Date(row.created_at);
      const factors = Array.isArray(row.trigger_factors)
        ? row.trigger_factors
        : [];

      const kategori = row.flag_rugi
        ? 'Penjualan di Bawah Modal'
        : 'Jumlah Barang Tidak Biasa';

      return {
        id: row.id,
        transactionId: row.transaction_id,
        kategori,
        kategoriSingkat: row.flag_rugi ? 'Margin' : 'Qty',
        nomorTransaksi: row.invoice_number,
        tanggalWaktu: date.toLocaleString('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'Asia/Jakarta',
        }),
        hari: date.toLocaleDateString('id-ID', {
          weekday: 'short',
          timeZone: 'Asia/Jakarta',
        }),
        totalTagihan: Number(row.total_amount),
        nominalDiterima: Number(row.cash_received || 0),
        selisih: Math.max(
          0,
          Number(row.total_amount) - Number(row.cash_received || 0)
        ),
        metodePembayaran: row.payment_method,
        kasir: row.cashier_name || '-',
        statusPembayaran: 'Lunas',
        status: row.review_status === 'pending'
          ? 'Belum Ditinjau'
          : 'Selesai',
        keputusanOwner: row.review_status === 'valid'
          ? 'Bukan Anomali'
          : row.review_status === 'confirmed'
            ? 'Anomali Dikonfirmasi'
            : null,
        deskripsiSingkat: factors.join(', ') || 'Transaksi terindikasi tidak biasa',
        analisisAI: row.explanation || '',
        faktorPemicu: factors,
        skor: Number(row.score),
        flagRugi: row.flag_rugi,
      };
    });

    return res.json({ success: true, data: anomalies });
  } catch (error) {
    console.error('Get anomalies error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data anomali.',
    });
  }
}

async function getAnomalyDetail(req, res) {
  try {
    const transactionId = Number(
      req.body.transactionId ||
        req.body.anomaly?.transactionId ||
        req.body.anomaly?.transaction_id
    );

    if (!Number.isInteger(transactionId) || transactionId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'ID transaksi tidak valid.',
      });
    }

    const result = await pool.query(
      `SELECT id, request_payload
       FROM app.transaction_anomalies
       WHERE transaction_id = $1`,
      [transactionId]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Data anomali tidak ditemukan.',
      });
    }

    const anomaly = result.rows[0];
    const explanation = await callAnomalyAI(
      '/explain-anomaly',
      anomaly.request_payload,
      30000
    );

    if (!explanation) {
      return res.status(503).json({
        success: false,
        message: 'Layanan penjelasan AI sedang tidak tersedia.',
      });
    }

    await pool.query(
      `UPDATE app.transaction_anomalies
       SET explanation = $1,
           explanation_source = $2,
           fallback_code = $3,
           fallback_message = $4,
           updated_at = NOW()
       WHERE id = $5`,
      [
        explanation.penjelasan || null,
        explanation.sumber_penjelasan || null,
        explanation.kode_fallback || null,
        explanation.pesan_fallback || null,
        anomaly.id,
      ]
    );

    return res.json({
      success: true,
      analysis: explanation.penjelasan || '',
      data: explanation,
    });
  } catch (error) {
    console.error('Anomaly detail error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Gagal meminta penjelasan anomali.',
    });
  }
}

async function updateAnomalyStatus(req, res) {
  try {
    const id = Number(req.params.id);
    const { status } = req.body;

    if (!Number.isInteger(id) || id <= 0 ||
        !['valid', 'confirmed'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'ID atau status anomali tidak valid.',
      });
    }

    const result = await pool.query(
      `UPDATE app.transaction_anomalies
       SET review_status = $1,
           reviewed_by = $2,
           reviewed_at = NOW(),
           updated_at = NOW()
       WHERE id = $3
       RETURNING id, review_status, reviewed_by, reviewed_at`,
      [status, req.user.id, id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Data anomali tidak ditemukan.',
      });
    }

    return res.json({
      success: true,
      message: 'Status anomali berhasil diperbarui.',
      data: result.rows[0],
    });
  } catch (error) {
    console.error('Update anomaly status error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui status anomali.',
    });
  }
}

module.exports = {
  callAnomalyAI,
  analyzeTransactionAnomaly,
  getAnomalies,
  getAnomalyDetail,
  updateAnomalyStatus,
};



