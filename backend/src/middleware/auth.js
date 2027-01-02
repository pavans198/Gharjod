
import jwt from 'jsonwebtoken';

// Verify Login Token
export function auth(req, res, next) {
  const token = (req.headers.authorization || '')
    .replace(/^Bearer\s+/i, '');

  if (!token) {
    return res.status(401).json({
      message: 'Authentication required'
    });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({
      message: 'Invalid or expired token'
    });
  }
}

// Admin Only
export function admin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({
      message: 'Admin access required'
    });
  }

  next();
}

// Agent Only
export function agent(req, res, next) {
  if (req.user?.role !== 'agent') {
    return res.status(403).json({
      message: 'Property Agent access required'
    });
  }

  next();
}

// Agent or customer (owner) listing their own property
export function lister(req, res, next) {
  if (!['agent', 'customer'].includes(req.user?.role)) {
    return res.status(403).json({ message: 'Login as owner or agent to list a property' });
  }
  next();
}
