import api from './api';

export const getSpareparts = async () => {
  const { data } = await api.get('/spare-parts');
  return data.data;
};

export const addNewSparepart = async (item) => {
  const { data } = await api.post('/spare-parts', {
    nama: item.nama.trim(),
    kategori: item.kategori.trim(),
    harga: Number(item.harga),
    hargaBeli: Number(item.hargaBeli),
    stok: Number(item.stok),
    minStok: Number(item.minStok),
  });

  return data;
};

export const updateSparepart = async (id, item) => {
  const { data } = await api.put(`/spare-parts/${id}`, {
    nama: item.nama.trim(),
    kategori: item.kategori.trim(),
    harga: Number(item.harga),
    hargaBeli: Number(item.hargaBeli),
    stok: Number(item.stok),
    minStok: Number(item.minStok),
    stokSebelumnya: Number(item.stokSebelumnya),
  });

  return data;
};

export const restockSparepart = async (id, quantity) => {
  const { data } = await api.patch(
    `/spare-parts/${id}/restock`,
    {
      quantity: Number(quantity),
      notes: 'Restok melalui aplikasi',
    }
  );

  return data;
};

export const deleteSparepart = async (id) => {
  const { data } = await api.delete(`/spare-parts/${id}`);
  return data;
};