import { Router } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { pool } from '../db.js';
import { mailReady, sendMail } from '../mailer.js';

const router = Router();
const limit = max => rateLimit({ windowMs: 15 * 60 * 1000, limit: max, message: { message: 'Too many attempts. Try again in 15 minutes.' } });
const hash = (email, code) => crypto.createHmac('sha256', process.env.JWT_SECRET).update(email + ':' + code).digest('hex');
const clean = value => String(value || '').trim().toLowerCase();
const isEmail = value => value.length <= 190 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

let ready;
const table = () => (ready ||= pool.execute(
  'CREATE TABLE IF NOT EXISTS otp_codes (email VARCHAR(190) NOT NULL, purpose VARCHAR(10) NOT NULL, code_hash CHAR(64) NOT NULL, tries INT NOT NULL DEFAULT 0, sent_at DATETIME NOT NULL, expires_at DATETIME NOT NULL, PRIMARY KEY (email, purpose))'
).catch(error => { ready = null; throw error; }));

// one new code a minute for each address
async function issue(email, purpose) {
  await table();
  const [recent] = await pool.execute('SELECT email FROM otp_codes WHERE email = ? AND purpose = ? AND sent_at > DATE_SUB(NOW(), INTERVAL 60 SECOND)', [email, purpose]);
  if (recent.length) return false;
  const code = String(crypto.randomInt(100000, 1000000));
  await pool.execute('REPLACE INTO otp_codes (email, purpose, code_hash, tries, sent_at, expires_at) VALUES (?, ?, ?, 0, NOW(), DATE_ADD(NOW(), INTERVAL 10 MINUTE))', [email, purpose, hash(email, code)]);
  try {
    await sendMail(email, 'Your GharJod code: ' + code, 'Your GharJod code is ' + code + '. It works for 10 minutes. Do not share it with anyone.');
  } catch (error) {
    await pool.execute('DELETE FROM otp_codes WHERE email = ? AND purpose = ?', [email, purpose]);
    throw error;
  }
  return true;
}

// five tries for each code, and a code works once
async function check(email, purpose, code) {
  await table();
  const [tried] = await pool.execute('UPDATE otp_codes SET tries = tries + 1 WHERE email = ? AND purpose = ? AND tries < 5 AND expires_at > NOW()', [email, purpose]);
  if (!tried.affectedRows) return false;
  const [used] = await pool.execute('DELETE FROM otp_codes WHERE email = ? AND purpose = ? AND code_hash = ?', [email, purpose, hash(email, String(code || '').trim())]);
  return used.affectedRows === 1;
}

// email, or a 10 digit mobile number that belongs to one account only
async function findUser(id) {
  const value = clean(id);
  const column = /^[6-9]\d{9}$/.test(value) ? 'phone' : 'email';
  const [rows] = await pool.execute('SELECT * FROM users WHERE ' + column + ' = ? LIMIT 2', [value]);
  return rows.length === 1 && rows[0].role !== 'admin' ? rows[0] : null;
}

const safe = handler => async (req, res, next) => {
  try { await handler(req, res, next); }
  catch (error) { console.error('OTP error:', error.message); res.status(500).json({ message: 'Could not send or check the code. Try again.' }); }
};

router.get('/status', (req, res) => res.json({ on: mailReady() }));

router.post('/send', limit(8), safe(async (req, res) => {
  if (!mailReady()) return res.status(503).json({ message: 'Email codes are not set up yet' });
  if (req.body?.purpose === 'register') {
    const email = clean(req.body.id);
    if (!isEmail(email)) return res.status(400).json({ message: 'Enter a valid email' });
    const [rows] = await pool.execute('SELECT id FROM users WHERE email = ?', [email]);
    if (rows.length) return res.status(409).json({ message: 'Email already registered' });
    const sent = await issue(email, 'register');
    return res.json({ message: sent ? 'Code sent to ' + email + '. Check Spam too.' : 'A code was just sent. Wait a minute before asking again.' });
  }
  const user = await findUser(req.body?.id);
  // not awaited, so the reply is the same whether the account exists or not
  if (user) issue(user.email, 'login').catch(error => console.error('OTP mail error:', error.message));
  res.json({ message: 'If the account exists, a code was sent to its email. Check Spam too.' });
}));

router.post('/login', limit(20), safe(async (req, res) => {
  const user = await findUser(req.body?.id);
  if (!user || !await check(user.email, 'login', req.body?.code)) return res.status(401).json({ message: 'Wrong or expired code' });
  const token = jwt.sign({ v: user.password_hash.slice(-12), id: user.id, role: user.role, name: user.name }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
}));

export const checkSignup = safe(async (req, res, next) => {
  if (!mailReady()) return next();
  if (!await check(clean(req.body?.email), 'register', req.body?.otp)) return res.status(400).json({ message: 'Enter the correct code sent to your email' });
  next();
});

export default router;
