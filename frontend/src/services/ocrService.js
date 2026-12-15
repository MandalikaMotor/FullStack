import api from './api';

export const scanNota = async (file) => {
  const formData = new FormData();
  formData.append('image', file);

  const { data } = await api.post('/ocr/scan', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 130000,
  });

  return data;
};

export const importOcrTransaction = async (payload) => {
  const { data } = await api.post(
    '/transactions/import-ocr',
    payload
  );

  return data;
};
