const jwt = require('jsonwebtoken');

const ROLE_ORDER = ['viewer', 'analyst', 'admin'];

const requireAuth = (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Missing access token.' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'dev-secret');
    req.user = payload;
    if (payload.status !== 'active') {
      return res.status(403).json({ error: 'User is inactive.' });
    }
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
};

const requireRole = (minimumRole) => (req, res, next) => {
  const { role } = req.user || {};
  if (!role) {
    return res.status(403).json({ error: 'Role not found.' });
  }
  const hasAccess = ROLE_ORDER.indexOf(role) >= ROLE_ORDER.indexOf(minimumRole);
  if (!hasAccess) {
    return res.status(403).json({ error: 'Insufficient permissions.' });
  }
  return next();
};

module.exports = {
  requireAuth,
  requireRole,
};
