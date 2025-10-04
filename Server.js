// server.js
const http = require('http');
const { handleRequest } = require('./router');

const server = http.createServer((req, res) => {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  handleRequest(req, res);
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
  console.log('📋 Endpoints:');
  console.log('   POST   /auth/login');
  console.log('   POST   /products          [Bearer required]');
  console.log('   GET    /products');
  console.log('   PUT    /products/:id      [Bearer required]');
  console.log('   POST   /transactions      [Bearer required]');
  console.log('   GET    /reports/inventory [Bearer required]');
  console.log('   GET    /reports/low-stock');
});
