// Aturan asosiasi Market Basket Analysis (Mandalika Motor)
// Struktur ini juga siap diganti dengan response JSON dari endpoint API AI/BE
export const MARKET_BASKET_RULES = [
  {
    triggers: ['oli', 'mpx', 'yamalube', 'shell', 'federal', 'motul'],
    recommendations: [
      {
        keywords: ['filter oli', 'saringan oli'],
        reason: 'Sering dibeli bersamaan saat ganti oli',
        confidence: '84%',
        lift: 2.8,
      },
      {
        keywords: ['busi', 'ngk', 'denso'],
        reason: 'Paket perawatan ringan bersama oli',
        confidence: '71%',
        lift: 2.1,
      },
      {
        keywords: ['oli gardan', 'gear oil'],
        reason: 'Pasangan wajib untuk motor matic',
        confidence: '79%',
        lift: 2.5,
      },
    ],
  },
  {
    triggers: ['cvt', 'v-belt', 'vbelt', 'roller'],
    recommendations: [
      {
        keywords: ['v-belt', 'vbelt', 'vanbelt'],
        reason: '9 dari 10 servis CVT mengganti V-Belt',
        confidence: '88%',
        lift: 3.1,
      },
      {
        keywords: ['roller', 'piece slide'],
        reason: 'Komponen pasangan satu set CVT',
        confidence: '82%',
        lift: 2.7,
      },
      {
        keywords: ['oli gardan', 'gemuk', 'grease'],
        reason: 'Pelumas pendukung area transmisi CVT',
        confidence: '68%',
        lift: 1.9,
      },
    ],
  },
  {
    triggers: ['kampas rem', 'rem', 'brake', 'cakram'],
    recommendations: [
      {
        keywords: ['minyak rem', 'dot 3', 'dot 4'],
        reason: 'Sering diganti bersamaan saat servis rem',
        confidence: '76%',
        lift: 2.4,
      },
      {
        keywords: ['kampas rem belakang', 'kampas rem depan'],
        reason: 'Cek & ganti sepasang depan-belakang',
        confidence: '64%',
        lift: 1.8,
      },
    ],
  },
  {
    triggers: ['aki', 'accu', 'kelistrikan', 'lampu'],
    recommendations: [
      {
        keywords: ['busi', 'sekring', 'bohlam'],
        reason: 'Pasangan pengecekan sistem kelistrikan',
        confidence: '73%',
        lift: 2.2,
      },
    ],
  },
  {
    triggers: ['ban', 'velg', 'roda'],
    recommendations: [
      {
        keywords: ['pentil', 'ban dalam', 'cairan tubeless'],
        reason: 'Pelengkap wajib saat penggantian ban',
        confidence: '86%',
        lift: 2.9,
      },
    ],
  },
];

/**
 * Menghasilkan daftar rekomendasi suku cadang berdasarkan item yang ada di keranjang nota.
 * Otomatis menyaring barang yang stoknya > 0 dan belum masuk di nota.
 */
export function getMarketBasketRecommendations(cartItems = [], availableSpareparts = [], limit = 4) {
  if (!Array.isArray(cartItems) || cartItems.length === 0) return [];
  if (!Array.isArray(availableSpareparts) || availableSpareparts.length === 0) return [];

  const cartPartIds = new Set(
    cartItems.filter((item) => item.type === 'part').map((item) => item.id)
  );
  const cartNamesLower = cartItems.map((item) => (item.nama || '').toLowerCase());

  const scoredMap = new Map();

  cartNamesLower.forEach((cartName, cartIdx) => {
    const sourceItemName = cartItems[cartIdx]?.nama || '';

    MARKET_BASKET_RULES.forEach((rule) => {
      const isTriggered = rule.triggers.some((kw) => cartName.includes(kw));
      if (!isTriggered) return;

      rule.recommendations.forEach((rec) => {
        availableSpareparts.forEach((part) => {
          if ((part.stok ?? 0) <= 0) return;
          if (cartPartIds.has(part.id)) return;

          const partNameLower = (part.nama || '').toLowerCase();
          const matchedPart = rec.keywords.some((kw) => partNameLower.includes(kw));
          if (!matchedPart) return;

          const existing = scoredMap.get(part.id);
          if (!existing || rec.lift > existing.lift) {
            scoredMap.set(part.id, {
              part,
              basedOn: sourceItemName,
              reason: rec.reason,
              confidence: rec.confidence,
              lift: rec.lift,
            });
          }
        });
      });
    });
  });

  // Fallback cerdas: jika item di keranjang belum punya rule spesifik,
  // tawarkan fast-moving parts yang stoknya tersedia & belum ada di nota
  if (scoredMap.size === 0) {
    availableSpareparts
      .filter((part) => (part.stok ?? 0) > 0 && !cartPartIds.has(part.id))
      .slice(0, 2)
      .forEach((part) => {
        scoredMap.set(part.id, {
          part,
          basedOn: cartItems[cartItems.length - 1]?.nama || 'Item Terpilih',
          reason: 'Suku cadang pelengkap populer di bengkel',
          confidence: '65%',
          lift: 1.6,
        });
      });
  }

  return Array.from(scoredMap.values())
    .sort((a, b) => b.lift - a.lift)
    .slice(0, limit);
}