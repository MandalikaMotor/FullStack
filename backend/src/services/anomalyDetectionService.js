
const { predictAnomaly, explainAnomaly } = require('./aiService');

const paymentMethods = {
  cash: 'Tunai',
  qris: 'QRIS',
  virtual_account: 'Transfer'
};

function buildAnomalyPayload(transaction, items, receivedAmount) {
  const total = Number(transaction.total_amount);
  const received = Number(receivedAmount);

  if (
    transaction.payment_status !== 'paid' ||
    receivedAmount == null ||
    !Number.isFinite(received) ||
    received < 0 ||
    !Number.isFinite(total) ||
    total <= 0 ||
    !paymentMethods[transaction.payment_method] ||
    !Array.isArray(items) ||
    items.length === 0
  ) {
    return null;
  }

  const date = new Date(transaction.created_at);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const jam = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  }).format(date);

  const aiItems = items.map(item => ({
    kode_part: item.kode_part,
    jumlah: Number(item.quantity),
    harga_satuan: Number(item.unit_price),
    harga_jual: Number(item.harga_jual),
    harga_beli: item.unit_cost == null
      ? null
      : Number(item.unit_cost),
    is_jasa: item.item_type === 'service' ||
      item.item_type === 'manual_service'
  }));

  const invalidItem = aiItems.some(item =>
    typeof item.kode_part !== 'string' ||
    !item.kode_part.trim() ||
    !Number.isSafeInteger(item.jumlah) ||
    item.jumlah <= 0 ||
    !Number.isFinite(item.harga_satuan) ||
    item.harga_satuan <= 0 ||
    !Number.isFinite(item.harga_jual) ||
    item.harga_jual <= 0 ||
    (
      item.harga_beli !== null &&
      (
        !Number.isFinite(item.harga_beli) ||
        item.harga_beli < 0
      )
    )
  );

  if (invalidItem) {
    return null;
  }

  return {
    no_nota: transaction.invoice_number,
    jam,
    metode_bayar: paymentMethods[transaction.payment_method],
    total,
    expected_amount: total,
    received_amount: received,
    items: aiItems
  };
}

async function detectTransactionAnomaly(
  transaction,
  items,
  receivedAmount
) {
  try {
    const payload = buildAnomalyPayload(
      transaction,
      items,
      receivedAmount
    );

    if (!payload) {
      console.warn(
        '[Anomaly] Data transaksi belum memenuhi kontrak AI'
      );

      return null;
    }

    const result = await predictAnomaly(payload);

    if (!result || typeof result.is_anomaly !== 'boolean') {
      return null;
    }

    return {
      payload,
      result
    };

  } catch (error) {
    console.warn('[Anomaly]', error.message);
    return null;
  }
}

async function explainTransactionAnomaly(payload) {
  if (!payload) {
    return null;
  }

  return explainAnomaly(payload);
}

module.exports = {
  buildAnomalyPayload,
  detectTransactionAnomaly,
  explainTransactionAnomaly
};
