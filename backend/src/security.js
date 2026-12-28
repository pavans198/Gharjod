import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { pool } from './db.js';

export const security = Router();
const bad = (res, message) => res.status(400).json({ message });

// deleted users and changed roles lose access immediately
security.use(async (req, res, next) => {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return next();
  let user;
  try { user = jwt.verify(token, process.env.JWT_SECRET); }
  catch { return next(); }
  try {
    const [rows] = await pool.execute('SELECT role, password_hash FROM users WHERE id = ?', [user.id]);
    if (!rows.length || rows[0].role !== user.role || rows[0].password_hash.slice(-12) !== user.v) return res.status(401).json({ message: 'Please log in again' });
    next();
  } catch (error) {
    console.error('Security check error:', error);
    res.status(500).json({ message: 'Something went wrong' });
  }
});

const strong = p => typeof p === 'string' && p.length >= 8 && p.length <= 72 && /[A-Za-z]/.test(p) && /[0-9]/.test(p);
const weak = 'Password needs 8 or more characters with letters and numbers';

security.post('/api/auth/register', rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, message: { message: 'Too many sign-ups. Try again later.' } }), (req, res, next) => {
  if (!strong(req.body?.password)) return bad(res, weak);
  next();
});

security.put('/api/profile/password', (req, res, next) => {
  if (!strong(req.body?.next)) return bad(res, weak);
  next();
});

security.post('/api/enquiries', (req, res, next) => {
  const b = req.body || {};
  const tooLong = (v, max) => v != null && (typeof v !== 'string' || v.length > max);
  if (tooLong(b.name, 120) || tooLong(b.email, 190) || tooLong(b.message, 1000)) return bad(res, 'Some details are too long');
  if (typeof b.phone !== 'string' || !/^[+0-9 -]{7,20}$/.test(b.phone.trim())) return bad(res, 'Enter a valid phone number');
  next();
});

// Lock an account for 15 minutes after 10 wrong passwords, from any address
const fails = new Map();
security.post('/api/auth/login', (req, res, next) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const now = Date.now();
  if (fails.size > 5000) fails.clear();
  let entry = fails.get(email);
  if (entry && now > entry.until) entry = undefined;
  if (entry && entry.count >= 10) return res.status(429).json({ message: 'Too many wrong passwords. Try again after 15 minutes.' });
  res.on('finish', () => {
    if (res.statusCode === 200) fails.delete(email);
    else if (res.statusCode === 401) fails.set(email, { count: (entry?.count || 0) + 1, until: now + 15 * 60 * 1000 });
  });
  next();
});
