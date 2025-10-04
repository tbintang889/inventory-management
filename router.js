// router.js
const { parse } = require('url');
const { routes } = require('./routes');
const { verifyJWT } = require('./jwt');

function matchRoute(method, path) {
  for (const key of Object.keys(routes)) {
    const [m, routePath] = key.split(' ');
    if (m !== method) continue;

    if (routePath.includes(':')) {
      const parts = routePath.split('/');
      const pathParts = path.split('/');
      if (parts.length === pathParts.length) {
        const params = {};
        let ok = true;
        for (let i = 0; i < parts.length; i++) {
          if (parts[i].startsWith(':')) params[parts[i].slice(1)] = pathParts[i];
          else if (parts[i] !== pathParts[i]) { ok = false; break; }
        }
        if (ok) return { handler: routes[key], params };
      }
    } else if (routePath === path) {
      return { handler: routes[key], params: {} };
    }
  }
  return null;
}

async function handleRequest(req, res) {
  const parsedUrl = parse(req.url, true);
  const path = parsedUrl.pathname;
  const method = req.method;

  const match = matchRoute(method, path);
  if (!match) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Endpoint not found' }));
    return;
  }

  try {
    // Protected endpoints: everything except login, GET /products, GET /reports/low-stock
    const protectedRoutes = [
  'POST /products',
  'PUT /products/:id',
  'POST /transactions',
  'GET /reports/inventory',
  'GET /products'              // tambahkan ini
];

    const key = Object.keys(routes).find(k => routes[k] === match.handler);
    let user = null;

    if (protectedRoutes.includes(key)) {
      user = verifyJWT(req, res);
      if (!user) return; // response sent by middleware
    }

    await match.handler(req, res, match.params, user);
  } catch (err) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: err.message }));
  }
}

module.exports = { handleRequest };
