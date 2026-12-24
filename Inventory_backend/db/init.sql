CREATE TABLE IF NOT EXISTS inventory_items (
    product_id VARCHAR(100) NOT NULL,
    product_name VARCHAR(255),
    quantity INT NOT NULL,
    expiration_date DATE,
    category VARCHAR(100),
    unit_price DOUBLE NOT NULL,
    reorder_level INT NOT NULL DEFAULT 10,
    owner_id BIGINT,
    sku VARCHAR(100), barcode VARCHAR(100),
    UNIQUE KEY uk_inventory_sku (sku), UNIQUE KEY uk_inventory_barcode (barcode),
    PRIMARY KEY (product_id)
);

CREATE TABLE IF NOT EXISTS stock_movements (
    id BIGINT NOT NULL AUTO_INCREMENT,
    product_id VARCHAR(100) NOT NULL,
    movement_type VARCHAR(3) NOT NULL,
    quantity INT NOT NULL,
    movement_date DATETIME NOT NULL,
    performed_by VARCHAR(100) NOT NULL DEFAULT 'system',
    PRIMARY KEY (id),
    INDEX idx_stock_movements_product_date (product_id, movement_date)
);

CREATE TABLE IF NOT EXISTS users (
    id BIGINT NOT NULL AUTO_INCREMENT,
    username VARCHAR(100) NOT NULL,
    email VARCHAR(254),
    password VARCHAR(100) NOT NULL,
    `role` VARCHAR(20) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_users_username (username),
    UNIQUE KEY uk_users_email (email)
);

CREATE TABLE IF NOT EXISTS suppliers (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(150) NOT NULL,
    email VARCHAR(254), phone VARCHAR(30), address VARCHAR(500),
    PRIMARY KEY (id), UNIQUE KEY uk_supplier_name (name)
);

CREATE TABLE IF NOT EXISTS purchase_orders (
    id BIGINT NOT NULL AUTO_INCREMENT,
    supplier_id BIGINT NOT NULL, product_id VARCHAR(100) NOT NULL,
    quantity INT NOT NULL, received_quantity INT NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL, created_at DATETIME NOT NULL,
    PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS inventory_locations (
    id BIGINT NOT NULL AUTO_INCREMENT,
    code VARCHAR(100) NOT NULL, warehouse VARCHAR(150), rack VARCHAR(150), bin VARCHAR(150),
    PRIMARY KEY (id), UNIQUE KEY uk_location_code (code)
);

CREATE TABLE IF NOT EXISTS stock_batches (
    id BIGINT NOT NULL AUTO_INCREMENT,
    product_id VARCHAR(100) NOT NULL, batch_number VARCHAR(100) NOT NULL,
    quantity INT NOT NULL, expiry_date DATE,
    PRIMARY KEY (id), INDEX idx_batch_product (product_id, batch_number)
);

CREATE TABLE IF NOT EXISTS sales (
    id BIGINT NOT NULL AUTO_INCREMENT,
    customer_name VARCHAR(150) NOT NULL, product_id VARCHAR(100) NOT NULL,
    quantity INT NOT NULL, unit_price DOUBLE NOT NULL, total_amount DOUBLE NOT NULL,
    created_at DATETIME NOT NULL, PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGINT NOT NULL AUTO_INCREMENT,
    username VARCHAR(100) NOT NULL, action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(100) NOT NULL, entity_id VARCHAR(100), details VARCHAR(4000),
    created_at DATETIME NOT NULL, PRIMARY KEY (id), INDEX idx_audit_created (created_at)
);

CREATE TABLE IF NOT EXISTS app_notifications (
    id BIGINT NOT NULL AUTO_INCREMENT,
    type VARCHAR(20) NOT NULL, message VARCHAR(500) NOT NULL,
    recipient_id BIGINT,
    is_read BOOLEAN NOT NULL DEFAULT FALSE, created_at DATETIME NOT NULL,
    PRIMARY KEY (id), INDEX idx_notification_recipient (recipient_id)
);

CREATE TABLE IF NOT EXISTS contact_messages (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(254) NOT NULL,
    message VARCHAR(4000) NOT NULL,
    created_at DATETIME NOT NULL,
    PRIMARY KEY (id)
);
