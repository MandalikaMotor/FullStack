
const db = require('../config/postgres');

const MARKET_BASKET_API_URL =
  process.env.MARKET_BASKET_API_URL;

const MARKET_BASKET_API_KEY =
  process.env.MARKET_BASKET_API_KEY;

// Komunikasi dengan AI Market Basket
const callMarketBasketAPI = async (
  endpoint,
  method = 'GET',
  body = null
) => {
  if (!MARKET_BASKET_API_URL || !MARKET_BASKET_API_KEY) {
    throw new Error(
      'Konfigurasi AI Market Basket belum tersedia'
    );
  }

  const baseUrl = MARKET_BASKET_API_URL.replace(/\/+$/, '');

  const response = await fetch(
    `${baseUrl}${endpoint}`,
    {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': MARKET_BASKET_API_KEY
      },
      ...(body ? {
        body: JSON.stringify(body)
      } : {}),
      signal: AbortSignal.timeout(15000)
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      data.detail || 'Gagal menghubungi AI Market Basket'
    );

    error.status = response.status;
    throw error;
  }

  return data;
};

// Mengecek status AI Market Basket
const checkMarketBasketHealth = async () => {
  const baseUrl = MARKET_BASKET_API_URL;

  if (!baseUrl) {
    throw new Error('URL AI Market Basket belum dikonfigurasi');
  }

  const response = await fetch(
    `${baseUrl.replace(/\/+$/, '')}/health`,
    {
      signal: AbortSignal.timeout(10000)
    }
  );

  if (!response.ok) {
    throw new Error('AI Market Basket tidak tersedia');
  }

  return response.json();
};

// Mengambil rekomendasi produk
const getMarketBasketRecommendations = async (
  items,
  topK = 3
) => {
  return callMarketBasketAPI(
    '/recommend',
    'POST',
    {
      items,
      top_k: topK
    }
  );
};

// Mengambil aturan asosiasi untuk Owner
const getMarketBasketRules = async (filters = {}) => {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null) {
      params.set(key, String(value));
    }
  }

  const query = params.toString();

  return callMarketBasketAPI(
    `/rules${query ? `?${query}` : ''}`
  );
};

// Mengambil penjelasan aturan asosiasi
const explainMarketBasketRules = async (options = {}) => {
  return callMarketBasketAPI(
    '/explain-rules',
    'POST',
    options
  );
};

// Mengambil basket dari transaksi yang sudah lunas
const getPaidTransactionBaskets = async () => {
  const { rows } = await db.query(`
    SELECT
      t.id AS transaction_id,
      ARRAY_AGG(DISTINCT item.kode ORDER BY item.kode) AS items
    FROM app.transactions t
    JOIN app.transaction_items ti
      ON ti.transaction_id = t.id

    LEFT JOIN app.spare_parts sp
      ON ti.item_type = 'spare_part'
      AND sp.id = ti.spare_part_id

    LEFT JOIN app.services s
      ON ti.item_type = 'service'
      AND s.id = ti.service_id

    CROSS JOIN LATERAL (
      SELECT CASE
        WHEN ti.item_type = 'spare_part'
          THEN sp.sku
        WHEN ti.item_type = 'service'
          THEN s.code
        ELSE NULL
      END AS kode
    ) item

    WHERE t.payment_status = 'paid'
      AND item.kode IS NOT NULL

    GROUP BY t.id
    HAVING COUNT(item.kode) > 0

    ORDER BY t.id
  `);

  return rows;
};

module.exports = {
  checkMarketBasketHealth,
  getMarketBasketRecommendations,
  getMarketBasketRules,
  explainMarketBasketRules,
  getPaidTransactionBaskets
};
