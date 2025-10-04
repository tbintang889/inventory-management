// InventoryManager.js
const mysql = require('mysql2/promise');
const EventEmitter = require('events');

class InventoryError extends Error { constructor(message){ super(message); this.name=this.constructor.name; } }
class NegativeStockError extends InventoryError {}
class InvalidTransactionError extends InventoryError {}
class UnauthorizedError extends InventoryError {}

const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'inventory_db'
};

class InventoryManager extends EventEmitter {
  constructor() {
    super();
    this.connection = null;
    this.init();
    this.on('lowStock', (product) => {
      console.log(`🚨 LOW STOCK ALERT: ${product.name} (ID: ${product.id}) - Stock: ${product.stock}`);
    });
  }

  async init() {
    this.connection = await mysql.createConnection(dbConfig);
    console.log('✅ InventoryManager connected to database');
  }

  checkUserPermission(user, action) {
    const permissions = {
      addProduct: ['admin', 'manager'],
      updateProduct: ['admin', 'manager'],
      deleteProduct: ['admin'],
      createTransaction: ['admin', 'manager', 'staff'],
      viewReports: ['admin', 'manager']
    };
    const allowed = permissions[action];
    if (!allowed) return true;
    return user && allowed.includes(user.role);
  }

  async addProduct(productId, name, price, stock, category, userId, user) {
    if (!this.checkUserPermission(user, 'addProduct')) {
      throw new UnauthorizedError('Insufficient permissions to add product');
    }
    if (stock < 0) throw new NegativeStockError('Stock cannot be negative');

    const sql = `INSERT INTO products (id, name, price, stock, category, created_by)
                 VALUES (?, ?, ?, ?, ?, ?)`;
    await this.connection.execute(sql, [productId, name, price, stock, category, userId]);
  }

  async updateProduct(productId, updates, user) {
    if (!this.checkUserPermission(user, 'updateProduct')) {
      throw new UnauthorizedError('Insufficient permissions to update product');
    }
    const allowedFields = ['name', 'price', 'stock', 'category'];
    const sets = [];
    const params = [];

    for (const f of allowedFields) {
      if (updates[f] !== undefined) {
        sets.push(`${f} = ?`);
        params.push(updates[f]);
      }
    }
    if (!sets.length) throw new InventoryError('No valid fields to update');

    params.push(productId);
    const sql = `UPDATE products SET ${sets.join(', ')} WHERE id = ?`;
    await this.connection.execute(sql, params);
  }

  async updateStock(productId, quantity, transactionType, userId) {
    const [rows] = await this.connection.execute(
      'SELECT stock, name FROM products WHERE id = ?', [productId]
    );
    if (!rows.length) throw new InventoryError('Product not found');

    const currentStock = rows[0].stock;
    const newStock = currentStock + quantity;
    if (newStock < 0) throw new NegativeStockError('Insufficient stock');

    await this.connection.execute('UPDATE products SET stock = ? WHERE id = ?', [newStock, productId]);

    if (newStock < 5) {
      this.emit('lowStock', { id: productId, name: rows[0].name, stock: newStock });
    }

    return newStock;
  }

  async createTransaction(transactionId, productId, quantity, type, customerId = null, userId, user) {
    if (!this.checkUserPermission(user, 'createTransaction')) {
      throw new UnauthorizedError('Insufficient permissions to create transaction');
    }
    if (!['purchase', 'sale'].includes(type)) {
      throw new InvalidTransactionError('Transaction type must be purchase or sale');
    }
    if (quantity <= 0) throw new InvalidTransactionError('Quantity must be positive');

    const [productRows] = await this.connection.execute(
      'SELECT price, name FROM products WHERE id = ?', [productId]
    );
    if (!productRows.length) throw new InventoryError('Product not found');

    const price = productRows[0].price;
    let totalAmount = price * quantity;
    let discount = 0;

    if (type === 'sale' && customerId) {
      const [customers] = await this.connection.execute(
        'SELECT category FROM customers WHERE id = ?', [customerId]
      );
      if (customers.length && customers[0].category === 'premium') {
        discount = 0.1;
        totalAmount = totalAmount * (1 - discount);
      }
    }

    const stockChange = type === 'purchase' ? quantity : -quantity;
    await this.updateStock(productId, stockChange, type, userId);

    const sql = `INSERT INTO transactions
                (id, product_id, quantity, type, customer_id, total_amount, discount, created_by)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
    await this.connection.execute(sql, [
      transactionId, productId, quantity, type, customerId, totalAmount, discount, userId
    ]);

    return { totalAmount, discount };
  }

  async getProductsByCategory(category, page = 1, pageSize = 10) {
    const offset = (page - 1) * pageSize;
    const safeLimit = Number.isInteger(pageSize) ? pageSize : 10;
    const safeOffset = Number.isInteger(offset) ? offset : 0;

    const sql = `SELECT * FROM products WHERE category = ?
                 ORDER BY id ASC
                 LIMIT ${safeLimit} OFFSET ${safeOffset}`;
    const [rows] = await this.connection.execute(sql, [category]);
    return rows;
  }

  async getProducts(page = 1, pageSize = 10, category = null) {
    const offset = (page - 1) * pageSize;
    const safeLimit = Number.isInteger(pageSize) ? pageSize : 10;
    const safeOffset = Number.isInteger(offset) ? offset : 0;

    let sql = 'SELECT * FROM products';
    const params = [];
    if (category) {
      sql += ' WHERE category = ?';
      params.push(category);
    }
    sql += ` ORDER BY id ASC LIMIT ${safeLimit} OFFSET ${safeOffset}`;
    const [rows] = await this.connection.execute(sql, params);
    return rows;
  }

  async getInventoryValue(user) {
    if (!this.checkUserPermission(user, 'viewReports')) {
      throw new UnauthorizedError('Insufficient permissions to view reports');
    }
    const [rows] = await this.connection.execute('SELECT SUM(price * stock) as totalValue FROM products');
    return rows[0].totalValue || 0;
  }

  async getProductHistory(productId) {
    const sql = `SELECT t.*, p.name as product_name, c.name as customer_name, u.username as created_by
                 FROM transactions t
                 LEFT JOIN products p ON t.product_id = p.id
                 LEFT JOIN customers c ON t.customer_id = c.id
                 LEFT JOIN users u ON t.created_by = u.id
                 WHERE t.product_id = ?
                 ORDER BY t.timestamp DESC`;
    const [rows] = await this.connection.execute(sql, [productId]);
    return rows;
  }

  async getLowStockProducts(threshold = 5) {
    const [rows] = await this.connection.execute('SELECT * FROM products WHERE stock < ?', [threshold]);
    return rows;
  }
}

module.exports = {
  InventoryManager,
  InventoryError,
  NegativeStockError,
  InvalidTransactionError,
  UnauthorizedError
};
