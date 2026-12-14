import api from './api';

export async function getAnomalies(days = 7) {
  const response = await api.get('/anomalies', {
    params: { days },
  });

  return response.data.data;
}

export async function requestAnomalyAnalysis(anomalyId) {
  const response = await api.post(
    `/anomalies/${encodeURIComponent(anomalyId)}/analysis`
  );

  return response.data.data.analysis;
}

export async function reviewAnomaly(anomalyId, decision) {
  const response = await api.patch(
    `/anomalies/${encodeURIComponent(anomalyId)}/review`,
    { decision }
  );

  return response.data.data;
}
