import { Router } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { mailReady, sendMail } from './mailer.js';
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
  req.account = user;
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

// Wrong passwords: 10 from one address, or 50 from all addresses, locks for 15 minutes
const fails = new Map();
const count = key => { const e = fails.get(key); return e && Date.now() < e.until ? e.count : 0; };
security.post('/api/auth/login', (req, res, next) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const mine = email + ' ' + req.ip;
  if (fails.size > 5000) fails.clear();
  if (count(mine) >= 10 || count(email) >= 50) return res.status(429).json({ message: 'Too many wrong passwords. Try again after 15 minutes.' });
  res.on('finish', () => {
    if (res.statusCode === 200) fails.delete(mine);
    else if (res.statusCode === 401) for (const key of [mine, email]) fails.set(key, { count: count(key) + 1, until: Date.now() + 15 * 60 * 1000 });
  });
  next();
});

const safe = handler => (req, res, next) => handler(req, res, next).catch(error => {
  console.error('Security error:', error.message);
  res.status(500).json({ message: 'Something went wrong' });
});

// Admin also needs an email code when ADMIN_OTP=on
const codes = new Map();
security.post('/api/auth/login', safe(async (req, res, next) => {
  if (process.env.ADMIN_OTP !== 'on' || !mailReady()) return next();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const [[user]] = await pool.execute('SELECT role, password_hash FROM users WHERE email = ?', [email]);
  if (user?.role !== 'admin' || !(await bcrypt.compare(String(req.body?.password || ''), user.password_hash))) return next();
  const saved = codes.get(email);
  const live = saved && Date.now() < saved.until && saved.tries < 5;
  const given = String(req.body?.adminCode || '').trim();
  if (given) {
    if (live) saved.tries++;
    if (!live || given !== saved.code) return res.status(401).json({ message: 'Wrong or expired admin code' });
    codes.delete(email);
    return next();
  }
  if (!saved || Date.now() - saved.sent > 60000) {
    const code = String(crypto.randomInt(100000, 1000000));
    await sendMail(email, 'GharJod admin login code', 'Your admin login code is ' + code + '. It works for 10 minutes.');
    codes.set(email, { code, tries: 0, sent: Date.now(), until: Date.now() + 10 * 60 * 1000 });
  }
  res.status(428).json({ needCode: true, message: 'Enter the 6 digit code sent to the admin email' });
}));

// Manager can view and approve, but not delete or change badges and plans, in the old Admin Panel too
security.use(safe(async (req, res, next) => {
  if (req.account?.role !== 'admin' || !['PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  if (!/^\/api\/(reports|wants|featured|trust\/agents|biz\/agents)\/[^/]+\/?$/i.test(req.path)) return next();
  const [rows] = await pool.execute('SELECT grade FROM admin_grades WHERE user_id = ?', [req.account.id])
    .catch(error => { if (error.errno === 1146) return [[]]; throw error; });
  if (rows[0]?.grade === 'manager') return res.status(403).json({ message: 'Your admin level does not allow this' });
  next();
}));

// One mobile number for one account
const phoneTaken = async (phone, id) => (await pool.execute('SELECT id FROM users WHERE phone = ? AND id <> ? LIMIT 1', [phone, id]))[0].length > 0;
const used = 'This mobile number is already on another account';
security.post('/api/auth/register', safe(async (req, res, next) => {
  const phone = String(req.body?.phone || '').trim();
  if (phone && await phoneTaken(phone, 0)) return res.status(409).json({ message: used });
  next();
}));
security.put('/api/profile', safe(async (req, res, next) => {
  const phone = String(req.body?.phone || '').trim();
  if (!req.account || !phone) return next();
  const [[me]] = await pool.execute('SELECT phone FROM users WHERE id = ?', [req.account.id]);
  if (me?.phone !== phone && await phoneTaken(phone, req.account.id)) return res.status(409).json({ message: used });
  next();
}));

// Each user can upload 40 photos in 24 hours
let ready;
const uploads = () => (ready ||= pool.execute('CREATE TABLE IF NOT EXISTS photo_uploads (user_id INT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX (user_id, created_at))')
  .catch(error => { ready = null; throw error; }));
security.post('/api/upload', safe(async (req, res, next) => {
  if (!req.account || req.account.role === 'admin') return next();
  await uploads();
  const [[row]] = await pool.execute('SELECT COUNT(*) AS n FROM photo_uploads WHERE user_id = ? AND created_at > DATE_SUB(NOW(), INTERVAL 1 DAY)', [req.account.id]);
  if (row.n >= 40) return res.status(429).json({ message: 'Daily photo limit reached. Try again tomorrow.' });
  await pool.execute('INSERT INTO photo_uploads (user_id) VALUES (?)', [req.account.id]);
  next();
}));
