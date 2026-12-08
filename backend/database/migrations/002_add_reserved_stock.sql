-- Jalankan satu kali pada database lama
-- yang belum memiliki kolom reserved_stock.

ALTER TABLE spare_parts
ADD COLUMN reserved_stock INT NOT NULL DEFAULT 0
AFTER stock,
ADD CONSTRAINT chk_reserved_stock
CHECK (reserved_stock >= 0 AND reserved_stock <= stock);