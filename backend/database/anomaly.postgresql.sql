
BEGIN;

CREATE TABLE IF NOT EXISTS app.transaction_anomalies (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    transaction_id INTEGER NOT NULL UNIQUE
        REFERENCES app.transactions(id),

    request_payload JSONB NOT NULL,

    is_anomaly BOOLEAN NOT NULL,
    score DOUBLE PRECISION NOT NULL,
    threshold DOUBLE PRECISION NOT NULL,
    flag_rugi BOOLEAN NOT NULL DEFAULT FALSE,

    trigger_factors JSONB NOT NULL DEFAULT '[]'::JSONB,
    model_name VARCHAR(100) NOT NULL,

    explanation TEXT,
    explanation_source VARCHAR(30),
    fallback_code VARCHAR(50),
    fallback_message TEXT,

    review_status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (review_status IN (
            'pending',
            'valid',
            'confirmed'
        )),

    reviewed_by INTEGER
        REFERENCES app.users(id),

    reviewed_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CHECK (jsonb_typeof(request_payload) = 'object'),
    CHECK (jsonb_typeof(trigger_factors) = 'array')
);

CREATE INDEX IF NOT EXISTS idx_anomalies_created_at
    ON app.transaction_anomalies(created_at);

CREATE INDEX IF NOT EXISTS idx_anomalies_review_status
    ON app.transaction_anomalies(review_status);

CREATE INDEX IF NOT EXISTS idx_anomalies_flag
    ON app.transaction_anomalies(is_anomaly);

DROP TRIGGER IF EXISTS trg_anomalies_updated_at
    ON app.transaction_anomalies;

CREATE TRIGGER trg_anomalies_updated_at
    BEFORE UPDATE ON app.transaction_anomalies
    FOR EACH ROW
    EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE app.transaction_anomalies
    ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON app.transaction_anomalies
    FROM PUBLIC, anon, authenticated;

REVOKE ALL ON SEQUENCE app.transaction_anomalies_id_seq
    FROM PUBLIC, anon, authenticated;

COMMIT;
