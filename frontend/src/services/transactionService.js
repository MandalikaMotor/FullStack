import api from './api';

// Membuat transaksi baru
export const createTransaction = async (payload) => {
  const { data } = await api.post('/transactions', payload);
  return data;
};

// Mengambil detail transaksi
export const getTransactionDetail = async (id) => {
  const { data } = await api.get(`/transactions/${id}`);
  return data;
};

// Mengecek status pembayaran Midtrans
export const getPaymentStatus = async (orderId) => {
  const { data } = await api.get(
    `/payments/status/${encodeURIComponent(orderId)}`
  );
  return data;
};

// Mengambil riwayat transaksi
export const getTransactions = async (params = {}) => {
  const { data } = await api.get('/transactions', { params });
  return data;
};