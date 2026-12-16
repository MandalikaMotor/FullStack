-- PostgreSQL / Supabase
-- Pengaturan profil bengkel Mandalika Motor

CREATE TABLE IF NOT EXISTS app.workshop_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    workshop_name VARCHAR(150) NOT NULL,
    whatsapp VARCHAR(30),
    address TEXT,
    operating_hours VARCHAR(100),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE app.workshop_settings
ENABLE ROW LEVEL SECURITY;

INSERT INTO app.workshop_settings (
    id,
    workshop_name,
    whatsapp,
    address,
    operating_hours
)
VALUES (
    1,
    'Mandalika Motor',
    NULL,
    'Jl. Raya Jakarta-Bogor No.287, Pakansari, Kec. Cibinong, Kabupaten Bogor, Jawa Barat 16915',
    '08.00 - 16.00 WIB'
)
ON CONFLICT (id) DO NOTHING;