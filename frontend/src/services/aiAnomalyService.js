import api from './api';

export async function fetchAnomalies(period = 7) {
  const { data } = await api.get('/anomalies', {
    params: { period },
  });
  return data?.data || [];
}

export async function requestAIAnomalyDetailAnalysis(transactionId) {
  const { data } = await api.post('/anomalies/ai/anomaly-detail', {
    transactionId,
  });
  return data?.analysis || '';
}

export async function updateAnomalyReview(anomalyId, status) {
  const { data } = await api.patch(
    `/anomalies/${anomalyId}/status`,
    { status }
  );
  return data;
}
