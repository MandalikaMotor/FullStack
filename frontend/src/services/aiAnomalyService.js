import api from './api';

const ANOMALY_STORAGE_KEY = 'mandalika_owner_anomalies_v3';

function parsePeriodDays(period) {
  if (typeof period === 'number' && Number.isFinite(period)) return period;
  const match = String(period || '').match(/\d+/);
  const num = match ? Number(match[0]) : 30;
  return [7, 14, 30].includes(num) ? num : 30;
}

export function syncAnomaliesCache(list) {
  try {
    const rows = Array.isArray(list) ? list : [];
    localStorage.setItem(ANOMALY_STORAGE_KEY, JSON.stringify(rows));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('anomalies-updated'));
    }
  } catch {
    // Abaikan jika localStorage penuh
  }
}

export async function fetchAnomalies(period = 30) {
  const days = parsePeriodDays(period);
  const { data } = await api.get('/anomalies', { params: { period: days } });
  const rows = Array.isArray(data?.data) ? data.data : [];
  syncAnomaliesCache(rows);
  return rows;
}

export async function requestAIAnomalyDetailAnalysis(anomaly) {
  const transactionId =
    anomaly?.transactionId || anomaly?.transaction_id || anomaly?.id;
  const { data } = await api.post('/anomalies/ai/anomaly-detail', {
    transactionId,
    anomaly,
  });
  return data?.analysis || data?.data?.penjelasan || '';
}

export async function updateAnomalyStatus(anomalyId, status) {
  const { data } = await api.patch(`/anomalies/${anomalyId}/status`, {
    status,
  });
  return data?.data || data;
}
