CREATE DATABASE IF NOT EXISTS mandalika_motor;

USE mandalika_motor;

CREATE TABLE IF NOT EXISTS payments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id VARCHAR(100) NOT NULL UNIQUE,
    gross_amount DECIMAL(15,2) NOT NULL,
    payment_type VARCHAR(50) DEFAULT NULL,
    transaction_status VARCHAR(30) NOT NULL DEFAULT 'pending',
    snap_token VARCHAR(255) DEFAULT NULL,
    redirect_url TEXT DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    username VARCHAR(50) NOT NULL UNIQUE,
    whatsapp VARCHAR(20) DEFAULT NULL,
    email VARCHAR(150) DEFAULT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('owner', 'kasir') NOT NULL DEFAULT 'kasir',

    status ENUM(
        'pending', 'active', 'rejected', 'inactive'
    ) NOT NULL DEFAULT 'pending',

    last_login_at DATETIME DEFAULT NULL,
    deleted_at DATETIME DEFAULT NULL,
    token_version INT UNSIGNED NOT NULL DEFAULT 0,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS services (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    price DECIMAL(15,2) NOT NULL CHECK (price >= 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS spare_parts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sku VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(100),

    purchase_price DECIMAL(15,2) NOT NULL
        CHECK (purchase_price >= 0),

    selling_price DECIMAL(15,2) NOT NULL
        CHECK (selling_price >= 0),

    stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
    reserved_stock INT NOT NULL DEFAULT 0,
    minimum_stock INT NOT NULL DEFAULT 0
        CHECK (minimum_stock >= 0),

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT chk_reserved_stock
        CHECK (reserved_stock >= 0 AND reserved_stock <= stock)
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS stock_movements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    spare_part_id INT NOT NULL,
    user_id INT NOT NULL,

    movement_type ENUM('in', 'out') NOT NULL,
    quantity INT NOT NULL CHECK (quantity > 0),
    notes TEXT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (spare_part_id)
        REFERENCES spare_parts(id),

    FOREIGN KEY (user_id)
        REFERENCES users(id)
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    invoice_number VARCHAR(100) NOT NULL UNIQUE,
    cashier_id INT NOT NULL,

    source ENUM('pos', 'ocr') NOT NULL DEFAULT 'pos',
    original_invoice_number VARCHAR(100) DEFAULT NULL UNIQUE,
    original_invoice_date DATE DEFAULT NULL,



    customer_name VARCHAR(150),
    customer_phone VARCHAR(20),
    motorcycle VARCHAR(150),
    license_plate VARCHAR(20),
    mechanic_name VARCHAR(100),

    subtotal DECIMAL(15,2) NOT NULL DEFAULT 0,
    discount DECIMAL(15,2) NOT NULL DEFAULT 0,
    total_amount DECIMAL(15,2) NOT NULL DEFAULT 0,

    payment_method ENUM(
        'cash', 'qris', 'virtual_account'
    ) NOT NULL,

    payment_status ENUM(
        'pending', 'paid', 'failed', 'cancelled'
    ) NOT NULL DEFAULT 'pending',

    cash_received DECIMAL(15,2) DEFAULT NULL,
    change_amount DECIMAL(15,2) DEFAULT NULL,

    payment_id INT DEFAULT NULL UNIQUE,
    paid_at DATETIME DEFAULT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (cashier_id)
        REFERENCES users(id),

    FOREIGN KEY (payment_id)
        REFERENCES payments(id),

    CHECK (subtotal >= 0),
    CHECK (discount >= 0 AND discount <= subtotal),
    CHECK (total_amount = subtotal - discount),
    CHECK (cash_received IS NULL OR cash_received >= 0),
    CHECK (change_amount IS NULL OR change_amount >= 0)
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS transaction_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    transaction_id INT NOT NULL,

    item_type ENUM(
        'service', 'manual_service', 'spare_part', 'ocr_spare_part'
    ) NOT NULL,

    service_id INT DEFAULT NULL,
    spare_part_id INT DEFAULT NULL,

    item_name VARCHAR(150) NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(15,2) NOT NULL,
    unit_cost DECIMAL(15,2) DEFAULT NULL,
    subtotal DECIMAL(15,2) NOT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (transaction_id)
        REFERENCES transactions(id),

    FOREIGN KEY (service_id)
        REFERENCES services(id),

    FOREIGN KEY (spare_part_id)
        REFERENCES spare_parts(id),

    CHECK (quantity > 0),
    CHECK (unit_price >= 0),
    CHECK (unit_cost IS NULL OR unit_cost >= 0),
    CHECK (subtotal = quantity * unit_price),

    CHECK (
        (item_type = 'service'
            AND service_id IS NOT NULL
            AND spare_part_id IS NULL)
        OR
        (item_type = 'manual_service'
            AND service_id IS NULL
            AND spare_part_id IS NULL)
        OR
        (item_type = 'spare_part'
            AND spare_part_id IS NOT NULL
            AND service_id IS NULL)
        OR
        (item_type = 'ocr_spare_part'
            AND service_id IS NULL
            AND spare_part_id IS NULL
            AND unit_cost IS NULL)
    )
) ENGINE=InnoDB;

