import api from './api';

export const getWorkshopSettings = async () => {
  const response = await api.get('/settings/workshop');
  return response.data.data;
};

export const updateWorkshopSettings = async (profile) => {
  const response = await api.put('/settings/workshop', {
    workshop_name: profile.namaBengkel,
    whatsapp: profile.noWhatsapp,
    address: profile.alamat,
    operating_hours: profile.jamOperasional,
  });

  return response.data.data;
};