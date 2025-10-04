// jwt.js
const jwt = require('jsonwebtoken');
const { jwtSecret } = require('./config');

function verifyJWT(req, res) {
  const auth = req.headers['authorization'];
  if (!auth || !auth.startsWith('Bearer ')) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Unauthorized: missing Bearer token' }));
    return null;
  }

  const token = auth.slice('Bearer '.length);
  try {
    const payload = jwt.verify(token, jwtSecret);
    return payload; // { id, username, role, ... }
  } catch (err) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Unauthorized: invalid token' }));
    return null;
  }
}

function signToken(user) {
  // user: { id, username, role }
  const jwt = require('jsonwebtoken');
  const { jwtSecret, jwtExpiresIn } = require('./config');
  return jwt.sign(user, jwtSecret, { expiresIn: jwtExpiresIn });
}

module.exports = { verifyJWT, signToken };
