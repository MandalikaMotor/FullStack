import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Bersihkan sisa data dummy yang pernah tersimpan di localStorage browser
const CLEANUP_FLAG = 'mandalika_clean_storage_v2';
try {
  if (!localStorage.getItem(CLEANUP_FLAG)) {
    [
      'mandalika_anomalies_v1',
      'mandalika_owner_anomalies_v2',
      'mandalika_owner_anomalies_v3',
      'mandalika_customer_history_v1',
      'mandalika_spareparts_v2',
      'mandalika_kasir_accounts_v1',
      'mandalika_ocr_transactions_v1',
    ].forEach((key) => localStorage.removeItem(key));
    localStorage.setItem(CLEANUP_FLAG, '1');
  }
} catch {
  // Abaikan jika localStorage tidak tersedia
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
