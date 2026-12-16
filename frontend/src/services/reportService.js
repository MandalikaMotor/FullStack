import api from './api';

export const getReport = async (startDate, endDate) => {
  const response = await api.get('/reports', {
    params: {
      start_date: startDate,
      end_date: endDate,
    },
  });

  return response.data.data;
};

const dateWIB = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const get = (type) =>
    parts.find((part) => part.type === type)?.value;

  return `${get('year')}-${get('month')}-${get('day')}`;
};

export const getTodayWIB = () => dateWIB();

export const getReportRange = (
  period,
  startDate,
  endDate
) => {
  const today = dateWIB();

  if (period === 'custom') {
    if (!startDate || !endDate || startDate > endDate) {
      throw new Error('Rentang tanggal tidak valid');
    }

    return {
      start: startDate,
      end: endDate,
      label: `${startDate} s/d ${endDate}`,
    };
  }

  if (period === 'mingguan') {
    const start = new Date(`${today}T00:00:00Z`);
    start.setUTCDate(start.getUTCDate() - 6);

    return {
      start: start.toISOString().slice(0, 10),
      end: today,
      label: '7 Hari Terakhir',
    };
  }

  if (period === 'bulanan') {
    return {
      start: `${today.slice(0, 7)}-01`,
      end: today,
      label: 'Bulan Ini',
    };
  }

  return {
    start: today,
    end: today,
    label: 'Hari Ini',
  };
};

const paymentLabels = {
  cash: 'Tunai',
  qris: 'QRIS',
  virtual_account: 'Virtual Account',
  transfer: 'Transfer',
};

const statusLabels = {
  paid: 'Lunas',
  pending: 'Menunggu',
  cancelled: 'Dibatalkan',
  failed: 'Gagal',
  needs_review: 'Perlu Verifikasi',
};

const mapTransaction = (row) => {
  const date = row.created_at
    ? new Date(row.created_at)
    : null;

  const waktu = row.original_invoice_date ||
    (date && !Number.isNaN(date.getTime())
      ? new Intl.DateTimeFormat('id-ID', {
          timeZone: 'Asia/Jakarta',
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }).format(date)
      : '-');

  return {
    databaseId: row.id,
    nota: row.original_invoice_number ||
      row.invoice_number || '-',
    waktu,
    pelanggan: row.customer_name || 'Pelanggan Umum',
    kendaraan: [
      row.motorcycle,
      row.license_plate,
    ].filter(Boolean).join(' / ') || '-',
    layanan: row.item_description || '-',
    mekanik: row.mechanic_name || '-',
    metode: paymentLabels[row.payment_method] || '-',
    total: Number(row.total_amount || 0),
    status: statusLabels[row.payment_status] || '-',
  };
};

export const mapReportData = (
  report,
  period,
  label
) => {
  const summary = report?.summary || {};
  const statuses = report?.transaction_status || {};

  const omzet = Number(summary.total_revenue || 0);
  const gross = Number(summary.gross_revenue || 0);

  const lunasTrx = Number(
    statuses.paid?.total_transactions || 0
  );

  const menungguTrx = Number(
    statuses.pending?.total_transactions || 0
  );

  const batalTrx = Number(
    statuses.cancelled?.total_transactions || 0
  ) + Number(
    statuses.failed?.total_transactions || 0
  );

  const transactions = (
    report?.transactions || []
  ).map(mapTransaction);

  const highestTransactions = (
    report?.highest_transactions || []
  ).map(mapTransaction);

  const chart = period === 'harian'
    ? (report?.hourly_report || []).map((row) => ({
        label: `${row.hour}.00`,
        nilai: Number(row.total_revenue),
      }))
    : (report?.daily_report || []).map((row) => ({
        label: row.date.slice(5),
        nilai: Number(row.total_revenue),
      }));

  const categories = [
    {
      nama: 'Jasa Servis',
      nominal: Number(summary.service_revenue || 0),
    },
    {
      nama: 'Suku Cadang & Oli',
      nominal: Number(summary.spare_part_revenue || 0),
    },
  ].map((item) => ({
    ...item,
    nilai: item.nominal,
    porsi: gross > 0
      ? `${Math.round(item.nominal / gross * 100)}%`
      : '0%',
  }));

  const payments = [
    {
      key: 'qris',
      nama: 'QRIS',
      color: 'bg-[#8C0000]',
    },
    {
      key: 'cash',
      nama: 'Tunai',
      color: 'bg-[#FFE100]',
    },
    {
      key: 'virtual_account',
      nama: 'Transfer / VA',
      color: 'bg-[#260000]',
    },
  ].map((item) => {
    const rows = (report?.payment_methods || [])
      .filter(payment =>
        payment.payment_method === item.key ||
        (item.key === 'virtual_account' &&
         payment.payment_method === 'transfer')
      );

    const nominal = rows.reduce(
      (sum, row) => sum + Number(row.total_revenue || 0),
      0
    );

    return {
      ...item,
      nominal,
      trx: rows.reduce(
        (sum, row) => sum + Number(row.total_transactions || 0),
        0
      ),
      persen: omzet > 0
        ? Math.round(nominal / omzet * 100)
        : 0,
    };
  });

  return {
    label,
    omzet,
    pertumbuhan: 'Pendapatan tercatat lunas',
    totalTrx: Number(summary.total_notes || 0),
    paidRevenueCount: Number(
      summary.total_transactions || 0
    ),
    lunasTrx,
    menungguTrx,
    batalTrx,
    perluVerifikasiTrx: Number(
      statuses.needs_review?.total_transactions || 0
    ),
    rataRata: Number(
      summary.average_transaction || 0
    ),
    rataServisRingan: Number(
  summary.average_service_transaction || 0
),
rataServisBesar: 0,
rataSparepart: Number(
  summary.average_spare_part_transaction || 0
),
    tertinggi: Number(
      summary.highest_transaction || 0
    ),
    ketTertinggi:
      highestTransactions[0]?.layanan ||
      'Belum ada transaksi lunas',
    chart,
    transactions,
    highestTransactions,
    categories,
    payments,
    financial: report?.financial || null,
  };
};
