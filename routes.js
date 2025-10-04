// routes.js
const url = require('url');
const { InventoryManager } = require('./InventoryManager');
const inventoryManager = new InventoryManager();

async function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => (body += chunk));
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}); }
      catch { reject(new Error('Invalid JSON')); }
    });
  });
}

function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

const routes = {
  'POST /auth/login': async (req, res) => {
    const { username, password } = await parseJsonBody(req);
    // Demo: static users (ganti dengan DB)
    const users = {
      admin: { id: 'U1', username: 'admin', role: 'admin', password: 'admin' },
      manager: { id: 'U2', username: 'manager', role: 'manager', password: 'manager' },
      staff: { id: 'U3', username: 'staff', role: 'staff', password: 'staff' }
    };
    const user = Object.values(users).find(u => u.username === username && u.password === password);
    if (!user) return send(res, 401, { error: 'Invalid credentials' });

    const { signToken } = require('./jwt');
    const token = signToken({ id: user.id, username: user.username, role: user.role });
    send(res, 200, { token, user: { id: user.id, username: user.username, role: user.role } });
  },

  'POST /products': async (req, res, params, user) => {
    const { productId, name, price, stock, category } = await parseJsonBody(req);
    if (!productId || !name || !price || !stock || !category) {
      return send(res, 400, { error: 'Missing required fields' });
    }
    await inventoryManager.addProduct(productId, name, price, stock, category, user.id, user);
    send(res, 201, { message: 'Product added successfully' });
  },

  'GET /products': async (req, res) => {
    const parsedUrl = url.parse(req.url, true);
    const page = parseInt(parsedUrl.query.page) || 1;
    const pageSize = parseInt(parsedUrl.query.pageSize) || 10;
    const category = parsedUrl.query.category || null;
    const products = await inventoryManager.getProducts(page, pageSize, category);
    send(res, 200, { page, pageSize, category, products });
  },

  'PUT /products/:id': async (req, res, params, user) => {
    const updates = await parseJsonBody(req);
    await inventoryManager.updateProduct(params.id, updates, user);
    send(res, 200, { message: 'Product updated successfully', productId: params.id, updatedFields: updates });
  },

  'POST /transactions': async (req, res, params, user) => {
    const { transactionId, productId, quantity, type, customerId } = await parseJsonBody(req);
    if (!transactionId || !productId || !quantity || !type) {
      return send(res, 400, { error: 'Missing required fields' });
    }
    const result = await inventoryManager.createTransaction(
      transactionId, productId, quantity, type, customerId, user.id, user
    );
    send(res, 201, { message: 'Transaction recorded successfully', ...result });
  },

  'GET /reports/inventory': async (req, res, params, user) => {
    const totalValue = await inventoryManager.getInventoryValue(user);
    send(res, 200, { totalInventoryValue: totalValue });
  },

  'GET /reports/low-stock': async (req, res) => {
    const parsedUrl = url.parse(req.url, true);
    const threshold = parseInt(parsedUrl.query.threshold) || 5;
    const lowStockProducts = await inventoryManager.getLowStockProducts(threshold);
    send(res, 200, { lowStockProducts });
  }
};

module.exports = { routes };
