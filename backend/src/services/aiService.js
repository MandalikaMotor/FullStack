
const AI_API_URL = (
  process.env.AI_API_URL || 'http://127.0.0.1:8000'
).replace(/\/+$/, '');

const AI_API_KEY = process.env.AI_API_KEY || '';

async function callAI(endpoint, method = 'GET', payload = null, timeout = 15000) {
  const controller = new AbortController();

  const timer = setTimeout(() => {
    controller.abort();
  }, timeout);

  try {
    const headers = {
      'Content-Type': 'application/json'
    };

    if (AI_API_KEY) {
      headers['X-API-Key'] = AI_API_KEY;
    }

    const options = {
      method,
      headers,
      signal: controller.signal
    };

    if (payload !== null) {
      options.body = JSON.stringify(payload);
    }

    const response = await fetch(
      `${AI_API_URL}${endpoint}`,
      options
    );

    if (!response.ok) {
      console.warn(
        `[AI Service] ${endpoint}: HTTP ${response.status}`
      );

      return null;
    }

    return await response.json();

  } catch (error) {
    console.warn(
      `[AI Service] ${endpoint}: ${error.message}`
    );

    return null;

  } finally {
    clearTimeout(timer);
  }
}

async function checkAIHealth() {
  return callAI('/health', 'GET', null, 5000);
}

async function predictAnomaly(nota) {
  return callAI('/predict-anomaly', 'POST', nota, 15000);
}

async function explainAnomaly(nota) {
  return callAI('/explain-anomaly', 'POST', nota, 20000);
}

module.exports = {
  checkAIHealth,
  predictAnomaly,
  explainAnomaly
};
