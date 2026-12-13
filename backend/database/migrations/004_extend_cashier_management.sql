ALTER TABLE users
MODIFY COLUMN status
ENUM('pending', 'active', 'rejected', 'inactive')
NOT NULL DEFAULT 'pending',
ADD COLUMN last_login_at DATETIME DEFAULT NULL,
ADD COLUMN deleted_at DATETIME DEFAULT NULL,
ADD COLUMN token_version INT UNSIGNED NOT NULL DEFAULT 0;