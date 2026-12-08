const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const store = require('./store');

const secret = () => process.env.JWT_SECRET || 'dev-only-change-me';
async function hashPassword(password) { return bcrypt.hash(password, 12); }
async function comparePassword(password, hash) { return bcrypt.compare(password, hash); }
function sign(user) { return jwt.sign({ sub: user.id, email: user.email }, secret(), { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }); }

function requireAuth(req, res, next) {
  const token = req.headers.authorization?.startsWith('Bearer ') && req.headers.authorization.slice(7);
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    const payload = jwt.verify(token, secret());
    const user = store.read().users.find(item => item.id === payload.sub);
    if (!user) return res.status(401).json({ error: 'User no longer exists' });
    req.user = user;
    next();
  } catch { return res.status(401).json({ error: 'Invalid or expired token' }); }
}
module.exports = { hashPassword, comparePassword, sign, requireAuth };
