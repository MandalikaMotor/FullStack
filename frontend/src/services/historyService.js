import {
  getTransactions,
  getTransactionDetail,
} from './transactionService';

const paymentMethods = {
  cash: 'Tunai',
  qris: 'QRIS',
  virtual_account: 'VA',
  transfer: 'Transfer',
};

const paymentStatuses = {
  paid: 'Lunas',
  pending: 'Menunggu',
  cancelled: 'Dibatalkan',
  failed: 'Gagal',
  needs_review: 'Perlu Verifikasi',
};

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const dateKey = (date) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);

const mapTransaction = (trx) => {
  const now = new Date();
  const yesterday = new Date(now.getTime() - 86400000);
  const createdAt = new Date(trx.created_at);

  const originalDate = trx.original_invoice_date
    ? String(trx.original_invoice_date).slice(0, 10)
    : null;

  const transactionDate = originalDate
    ? new Date(`${originalDate}T00:00:00+07:00`)
    : createdAt;

  const key = dateKey(transactionDate);

  const tanggal =
    key === dateKey(now)
      ? 'Hari Ini'
      : key === dateKey(yesterday)
        ? 'Kemarin'
        : dateFormatter.format(transactionDate);

  const waktu = trx.source === 'ocr'
    ? '-'
    : new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
      }).format(createdAt);

  const invoice =
    trx.original_invoice_number || trx.invoice_number;

  return {
    databaseId: trx.id,
    id: invoice,
    fullId: `#${invoice}`,
    tanggal,
    tanggalLengkap: dateFormatter.format(transactionDate),
    waktu,
    pelanggan: trx.customer_name || 'Pelanggan Umum',
    kendaraan:
      [trx.motorcycle, trx.license_plate]
        .filter(Boolean)
        .join(' \u00b7 ') || '-',
    kasir: trx.cashier_name || '-',
    mekanik: trx.mechanic_name || '-',
    metode: paymentMethods[trx.payment_method] || '-',
    status: paymentStatuses[trx.payment_status] || 'Tidak diketahui',
    subtotal: Number(trx.subtotal),
    diskon: Number(trx.discount),
    total: Number(trx.total_amount),
    tunaiDiterima: trx.cash_received,
    kembalian: trx.change_amount,
    sumber: trx.source,
    items: (trx.items || []).map((item) => ({
      deskripsi: item.item_name,
      qty: Number(item.quantity),
      harga: Number(item.unit_price),
    })),
  };
};

export const loadTransactionHistory = async (params = {}) => {
  const response = await getTransactions(params);

  if (!response.success || !Array.isArray(response.data)) {
    throw new Error('Gagal mengambil riwayat transaksi');
  }

  return response.data.map(mapTransaction);
};

export const loadTransactionNota = async (id) => {
  const response = await getTransactionDetail(id);

  if (!response.success || !response.data) {
    throw new Error('Gagal mengambil detail nota');
  }

  return mapTransaction(response.data);
};
