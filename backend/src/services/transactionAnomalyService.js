
const db = require('../config/postgres');

const {
  detectTransactionAnomaly,
  saveAnomalyResult
} = require('./anomalyDetectionService');

async function processTransactionAnomaly(transactionId) {
  try {
    const { rows: transactions } = await db.query(
      `SELECT t.*, p.gross_amount
       FROM app.transactions t
       LEFT JOIN app.payments p
         ON p.id = t.payment_id
       WHERE t.id = $1
         AND t.payment_status = 'paid'
         AND t.source = 'pos'
         AND NOT EXISTS (
           SELECT 1
           FROM app.transaction_anomalies a
           WHERE a.transaction_id = t.id
         )`,
      [transactionId]
    );

    if (transactions.length === 0) {
      return null;
    }

    const transaction = transactions[0];

    const { rows: items } = await db.query(
      `SELECT
         ti.*,
         COALESCE(sp.sku, s.code) AS kode_part,
         COALESCE(sp.selling_price, s.price) AS harga_jual
       FROM app.transaction_items ti
       LEFT JOIN app.spare_parts sp
         ON sp.id = ti.spare_part_id
       LEFT JOIN app.services s
         ON s.id = ti.service_id
       WHERE ti.transaction_id = $1
  AND ti.item_type = 'spare_part'
ORDER BY ti.id`,
      [transactionId]
    );

    if (items.length === 0) {
  console.log(
    '[Anomaly] Transaksi tanpa sparepart, analisis dilewati:',
    transactionId
  );

  return null;
}

if (
  items.some(item =>
    !item.kode_part || item.harga_jual == null
  )
) {
      console.warn(
        '[Anomaly] Transaksi memiliki item tanpa referensi katalog:',
        transactionId
      );

      return null;
    }

    let receivedAmount;

    if (transaction.payment_method === 'cash') {
      if (
        transaction.cash_received == null ||
        transaction.change_amount == null
      ) {
        return null;
      }

      receivedAmount =
        Number(transaction.cash_received) -
        Number(transaction.change_amount);

    } else {
      if (transaction.gross_amount == null) {
        return null;
      }

      receivedAmount = Number(transaction.gross_amount);
    }

    const detection = await detectTransactionAnomaly(
      transaction,
      items,
      receivedAmount
    );

    if (!detection) {
      return null;
    }

    const saved = await saveAnomalyResult(
      transactionId,
      detection
    );

    if (saved) {
      console.log(
        '[Anomaly] Hasil deteksi tersimpan:',
        transaction.invoice_number,
        detection.result.is_anomaly
          ? 'ANOMALI'
          : 'NORMAL'
      );
    }

    return saved;

  } catch (error) {
    console.warn(
      '[Anomaly] Pemeriksaan gagal:',
      error.message
    );

    return null;
  }
}

module.exports = {
  processTransactionAnomaly
};
