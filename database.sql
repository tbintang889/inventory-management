CREATE DATABASE IF NOT EXISTS inventory_db;
USE inventory_db;

-- Tabel Users untuk authentication
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role ENUM('admin', 'manager', 'staff') DEFAULT 'staff',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Tabel Products
CREATE TABLE IF NOT EXISTS products (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    stock INT NOT NULL,
    category VARCHAR(100) NOT NULL,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id)
);

-- Tabel Suppliers
CREATE TABLE IF NOT EXISTS suppliers (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    contact VARCHAR(255),
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id)
);

-- Tabel Customers
CREATE TABLE IF NOT EXISTS customers (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    category ENUM('regular', 'premium') DEFAULT 'regular',
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id)
);

-- Tabel Transactions
CREATE TABLE IF NOT EXISTS transactions (
    id VARCHAR(50) PRIMARY KEY,
    product_id VARCHAR(50) NOT NULL,
    quantity INT NOT NULL,
    type ENUM('purchase', 'sale') NOT NULL,
    customer_id VARCHAR(50),
    supplier_id VARCHAR(50),
    total_amount DECIMAL(10,2),
    discount DECIMAL(5,2) DEFAULT 0,
    created_by INT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id),
    FOREIGN KEY (customer_id) REFERENCES customers(id),
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
);

-- Sample Data
-- Default admin user (password: admin123)
INSERT INTO users (username, email, password, role) VALUES 
('admin', 'admin@inventory.com', '$2a$10$8SJYzX5Y5Y5Y5Y5Y5Y5Y5.Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y', 'admin'),
('manager1', 'manager@inventory.com', '$2a$10$8SJYzX5Y5Y5Y5Y5Y5Y5Y5.Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y', 'manager'),
('staff1', 'staff@inventory.com', '$2a$10$8SJYzX5Y5Y5Y5Y5Y5Y5Y5.Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y', 'staff');

INSERT INTO products (id, name, price, stock, category, created_by) VALUES
('P001', 'Laptop Gaming', 15000000, 10, 'Electronics', 1),
('P002', 'Mouse Wireless', 250000, 50, 'Electronics', 1),
('P003', 'Office Chair', 1200000, 15, 'Furniture', 1);

INSERT INTO customers (id, name, email, category, created_by) VALUES
('C001', 'John Doe', 'john@email.com', 'regular', 1),
('C002', 'Jane Smith', 'jane@email.com', 'premium', 1);

INSERT INTO suppliers (id, name, contact, created_by) VALUES
('S001', 'Tech Supplier', 'contact@tech.com', 1);