-- Jalankan satu kali pada database dengan struktur users lama.
-- Jangan jalankan pada database yang sudah dimigrasikan.

ALTER TABLE users
ADD COLUMN username VARCHAR(50) NULL UNIQUE AFTER name,
ADD COLUMN whatsapp VARCHAR(20) NULL AFTER username,
MODIFY COLUMN email VARCHAR(150) NULL;

UPDATE users
SET username = CONCAT('user.', id)
WHERE username IS NULL;

ALTER TABLE users
MODIFY COLUMN username VARCHAR(50) NOT NULL;