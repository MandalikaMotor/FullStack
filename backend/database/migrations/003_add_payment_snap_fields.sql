-- Menambahkan penyimpanan token dan URL pembayaran Midtrans
-- Jalankan satu kali pada database versi sebelumnya

ALTER TABLE payments
ADD COLUMN snap_token VARCHAR(255) DEFAULT NULL,
ADD COLUMN redirect_url TEXT DEFAULT NULL;