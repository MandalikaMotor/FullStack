import api from './api';

/**
 * Service layer untuk Deteksi Anomali Mandalika Motor.
 * Seluruh data anomali dan analisis AI diambil dari endpoint backend.
 */

export async function fetchAnomalies(period) {
  const { data } = await api.get('/anomalies', { params: { period } });
  return data;
}

export async function requestAIAnomalyDetailAnalysis(anomaly) {
  const { data } = await api.post('/ai/anomaly-detail', { anomaly });
  return data?.analysis || '';
}
