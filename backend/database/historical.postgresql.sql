BEGIN;

-- Mendukung transaksi historis tanpa identitas kasir
ALTER TABLE app.transactions
ALTER COLUMN cashier_id DROP NOT NULL;

-- Menambahkan sumber transaksi historis
ALTER TABLE app.transactions
DROP CONSTRAINT IF EXISTS transactions_source_check;

ALTER TABLE app.transactions
ADD CONSTRAINT transactions_source_check
CHECK (source IN ('pos', 'ocr', 'historical'));

-- Transaksi baru tetap wajib memiliki kasir
ALTER TABLE app.transactions
ADD CONSTRAINT chk_transaction_cashier
CHECK (
    source = 'historical'
    OR cashier_id IS NOT NULL
);

-- Menyimpan informasi asli dari data historis
CREATE TABLE IF NOT EXISTS app.historical_transaction_details (
    transaction_id INTEGER PRIMARY KEY
        REFERENCES app.transactions(id),

    original_payment_status TEXT,

    expected_amount NUMERIC(15,2),

    received_amount NUMERIC(15,2),

    is_anomaly BOOLEAN,

    anomaly_type TEXT,

    anomaly_score DOUBLE PRECISION,

    is_synthetic BOOLEAN,

    source_data JSONB NOT NULL,

    imported_at TIMESTAMPTZ NOT NULL
        DEFAULT CURRENT_TIMESTAMP
);

-- Keamanan database
ALTER TABLE app.historical_transaction_details
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON app.historical_transaction_details
FROM PUBLIC, anon, authenticated;


ALTER TABLE app.transactions
DROP CONSTRAINT transactions_payment_method_check;

ALTER TABLE app.transactions
ADD CONSTRAINT transactions_payment_method_check
CHECK (
  payment_method IN ('cash', 'qris', 'virtual_account')
  OR (source = 'historical' AND payment_method = 'transfer')
);

ALTER TABLE app.transactions
DROP CONSTRAINT transactions_payment_status_check;

ALTER TABLE app.transactions
ADD CONSTRAINT transactions_payment_status_check
CHECK (
  payment_status IN ('pending', 'paid', 'failed', 'cancelled')
  OR (source = 'historical' AND payment_status = 'needs_review')
);

COMMIT;
