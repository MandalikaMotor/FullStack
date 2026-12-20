import api from '../services/api';

const STORAGE_KEY = 'mandalika_spareparts_v2';

function toSafeNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function extractApiList(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.items)) return payload.data.items;
  if (Array.isArray(payload?.items)) return payload.items;
  return null;
}

function extractApiItem(payload) {
  if (!payload || typeof payload !== 'object') return null;
  if (payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)) {
    return payload.data.item || payload.data;
  }
  return payload.item || payload;
}

function normalizeSparepart(item) {
  if (!item || typeof item !== 'object') return null;

  const rawId = item.id ?? item._id ?? item.spare_part_id ?? '';
  const rawKode = item.kode ?? item.code ?? item.sku ?? '';
  const rawNama = item.nama ?? item.name ?? '';
  const rawKategori = item.kategori ?? item.category ?? 'Mesin';

  const harga = Math.max(0, toSafeNumber(item.harga ?? item.price ?? item.harga_jual, 0));
  const hargaBeli = Math.max(
    0,
    toSafeNumber(item.hargaBeli ?? item.harga_beli ?? item.cost_price, 0)
  );
  const stok = Math.max(0, toSafeNumber(item.stok ?? item.stock ?? item.qty, 0));
  const stokReserved = Math.max(
    0,
    toSafeNumber(item.stokReserved ?? item.stok_reserved ?? item.reserved_stock, 0)
  );
  const minStok = Math.max(
    1,
    toSafeNumber(item.minStok ?? item.min_stok ?? item.min_stock, 10)
  );

  return {
    ...item,
    id: String(rawId),
    kode: String(rawKode),
    nama: String(rawNama).trim(),
    kategori: String(rawKategori).trim() || 'Mesin',
    harga,
    hargaBeli,
    stok,
    stokReserved,
    minStok,
  };
}

export function getAvailableStock(item) {
  if (!item || typeof item !== 'object') return 0;
  const stok = Math.max(0, toSafeNumber(item.stok, 0));
  const reserved = Math.max(0, toSafeNumber(item.stokReserved, 0));
  return Math.max(0, stok - reserved);
}

export function getSpareparts() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeSparepart).filter(Boolean);
  } catch {
    return [];
  }
}

export function saveSpareparts(items) {
  const normalized = Array.isArray(items)
    ? items.map(normalizeSparepart).filter(Boolean)
    : [];
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('spareparts-updated'));
  }
  return normalized;
}

export function addNewSparepart({
  nama,
  kode,
  kategori = 'Mesin',
  harga,
  hargaBeli = 0,
  stok,
  stokReserved = 0,
  minStok = 10,
}) {
  const current = getSpareparts();
  const cleanName = String(nama ?? '').trim();
  const newItem = normalizeSparepart({
    id: `SP-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
    kode: String(kode ?? '').trim() || `PRT-${Math.floor(100 + Math.random() * 900)}`,
    nama: cleanName,
    kategori,
    harga,
    hargaBeli,
    stok,
    stokReserved,
    minStok,
  });
  saveSpareparts([newItem, ...current]);
  return newItem;
}

export function restockSparepart(id, tambahanStok) {
  const delta = toSafeNumber(tambahanStok, 0);
  if (delta <= 0) return getSpareparts();

  const targetId = String(id ?? '');
  const current = getSpareparts();
  const updated = current.map((item) =>
    item.id === targetId || (item.kode && item.kode === targetId)
      ? { ...item, stok: Math.max(0, item.stok + delta) }
      : item
  );
  return saveSpareparts(updated);
}

export function deductSparepartsStock(purchasedItems = []) {
  if (!Array.isArray(purchasedItems) || purchasedItems.length === 0) {
    return getSpareparts();
  }

  const current = getSpareparts();
  const updated = current.map((item) => {
    const bought = purchasedItems.find(
      (p) =>
        (p?.id && String(p.id) === item.id) ||
        (p?.kode && item.kode && String(p.kode) === item.kode)
    );
    if (!bought) return item;
    const qty = Math.max(0, toSafeNumber(bought.qty ?? bought.jumlah, 0));
    return { ...item, stok: Math.max(0, item.stok - qty) };
  });
  return saveSpareparts(updated);
}

export function updateSparepart(id, updatedFields = {}) {
  const targetId = String(id ?? '');
  const current = getSpareparts();
  const updated = current.map((item) => {
    if (item.id !== targetId && (!item.kode || item.kode !== targetId)) {
      return item;
    }
    return normalizeSparepart({
      ...item,
      ...updatedFields,
      id: item.id,
      harga: updatedFields.harga ?? item.harga,
      hargaBeli: updatedFields.hargaBeli ?? item.hargaBeli,
      stok: updatedFields.stok ?? item.stok,
      stokReserved: updatedFields.stokReserved ?? item.stokReserved,
      minStok: updatedFields.minStok ?? item.minStok,
    });
  });
  return saveSpareparts(updated);
}

export function deleteSparepart(id) {
  const targetId = String(id ?? '');
  const current = getSpareparts();
  const updated = current.filter(
    (item) => item.id !== targetId && (!item.kode || item.kode !== targetId)
  );
  return saveSpareparts(updated);
}

export async function fetchSparepartsFromApi() {
  const response = await api.get('/spare-parts');
  const rows = extractApiList(response.data);
  if (!rows) {
    return getSpareparts();
  }
  const normalized = rows.map(normalizeSparepart).filter(Boolean);
  saveSpareparts(normalized);
  return normalized;
}

export async function createSparepartApi(payload) {
  const response = await api.post('/spare-parts', {
    kode: payload?.kode ? String(payload.kode).trim() : undefined,
    nama: String(payload?.nama ?? '').trim(),
    kategori: String(payload?.kategori ?? 'Mesin').trim() || 'Mesin',
    hargaBeli: Math.max(0, toSafeNumber(payload?.hargaBeli ?? payload?.harga_beli, 0)),
    harga: Math.max(0, toSafeNumber(payload?.harga, 0)),
    stok: Math.max(0, parseInt(payload?.stok, 10) || 0),
    minStok: Math.max(0, parseInt(payload?.minStok ?? payload?.min_stok, 10) || 0),
  });
  const created = normalizeSparepart(extractApiItem(response.data));
  if (created) {
    const current = getSpareparts();
    saveSpareparts([created, ...current.filter((item) => item.id !== created.id)]);
  }
  return created;
}

export async function updateSparepartApi(id, payload) {
  const encodedId = encodeURIComponent(String(id));
  const response = await api.put(`/spare-parts/${encodedId}`, {
    kode: payload?.kode ? String(payload.kode).trim() : undefined,
    nama: String(payload?.nama ?? '').trim(),
    kategori: String(payload?.kategori ?? 'Mesin').trim() || 'Mesin',
    hargaBeli: Math.max(0, toSafeNumber(payload?.hargaBeli ?? payload?.harga_beli, 0)),
    harga: Math.max(0, toSafeNumber(payload?.harga, 0)),
    stok: Math.max(0, parseInt(payload?.stok, 10) || 0),
    minStok: Math.max(0, parseInt(payload?.minStok ?? payload?.min_stok, 10) || 0),
  });
  const updatedItem = normalizeSparepart(extractApiItem(response.data));
  if (updatedItem) {
    const current = getSpareparts();
    saveSpareparts(
      current.map((item) => (item.id === updatedItem.id ? updatedItem : item))
    );
  }
  return updatedItem;
}

export async function restockSparepartApi(id, qty) {
  const encodedId = encodeURIComponent(String(id));
  const response = await api.patch(`/spare-parts/${encodedId}/restock`, {
    qty: Math.max(1, parseInt(qty, 10) || 1),
  });
  const updatedItem = normalizeSparepart(extractApiItem(response.data));
  if (updatedItem) {
    const current = getSpareparts();
    saveSpareparts(
      current.map((item) => (item.id === updatedItem.id ? updatedItem : item))
    );
  }
  return updatedItem;
}

export async function deleteSparepartApi(id) {
  const encodedId = encodeURIComponent(String(id));
  await api.delete(`/spare-parts/${encodedId}`);
  deleteSparepart(id);
}

export async function renameSparepartCategoryApi(oldCategory, newCategory) {
  const cleanOld = String(oldCategory ?? '').trim();
  const cleanNew = String(newCategory ?? '').trim();
  const response = await api.patch('/spare-parts/category', {
    oldCategory: cleanOld,
    newCategory: cleanNew,
  });
  const current = getSpareparts();
  const updated = current.map((item) =>
    item.kategori === cleanOld ? { ...item, kategori: cleanNew } : item
  );
  saveSpareparts(updated);
  return response.data;
}