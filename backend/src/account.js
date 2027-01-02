import express, { Router } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { pool } from './db.js';
import { auth } from './middleware/auth.js';
import { savePhoto } from './photos.js';
import { mailReady, sendMail } from './mailer.js';

const COOKIE = 'gj_session';
const migration = fs.readFileSync(new URL('../migrations/001_user_profile.sql', import.meta.url), 'utf8').replace(/--.*$/gm, '');
let ready;
const table = () => (ready ||= pool.query(migration).catch(error => { ready = null; throw error; }));

const DEFAULTS = { google_sub: null, picture: null, has_password: 1, email_verified: 0, notify_enquiry: 1, notify_copy: 0, logout_all_at: 0, last_login: null };
async function profileOf(id) {
  await table();
  const [rows] = await pool.execute('SELECT * FROM user_profile WHERE user_id = ?', [id]);
  return rows[0] || DEFAULTS;
}
// column names come from this file only, never from the request
export async function setProfile(id, values) {
  await table();
  const keys = Object.keys(values);
  await pool.execute(
    'INSERT INTO user_profile (user_id, ' + keys.join(', ') + ') VALUES (?' + ', ?'.repeat(keys.length) + ') ON DUPLICATE KEY UPDATE ' + keys.map(k => k + ' = VALUES(' + k + ')').join(', '),
    [id, ...keys.map(k => values[k])]);
}

const readCookie = req => (req.headers.cookie || '').split(';').map(c => c.trim()).find(c => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
const sameSite = req => { try { return new URL(req.headers.origin).host === req.headers.host; } catch { return false; } };
const cookieOptions = req => ({ httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/' });
const LOGIN_PATHS = ['/api/auth/login', '/api/otp/login', '/api/account/google'];

// The real login token lives in an HttpOnly cookie that page scripts cannot read.
// The browser keeps only a stand-in, and the cookie counts only when that stand-in is sent.
function moveToCookie(req, res, data) {
  const { iat, exp, ...claims } = jwt.decode(data.token);
  const remember = req.body?.remember;
  const life = remember === true ? 30 * 86400 : remember === false ? 86400 : 7 * 86400;
  const token = jwt.sign(claims, process.env.JWT_SECRET, { expiresIn: life });
  if (!sameSite(req)) return { ...data, token };
  res.cookie(COOKIE, token, { ...cookieOptions(req), ...(remember === false ? {} : { maxAge: life * 1000 }) });
  const standIn = Buffer.from(JSON.stringify({ exp: jwt.decode(token).exp })).toString('base64url');
  return { ...data, token: 'cookie.' + standIn + '.x' };
}

export async function accountSession(req, res, next) {
  try {
    if (/^Bearer\s+cookie\./i.test(req.headers.authorization || '')) {
      const real = readCookie(req);
      if (real) req.headers.authorization = 'Bearer ' + real;
    }
    const path = req.path.replace(/\/+$/, '').toLowerCase();
    if (req.method === 'POST' && LOGIN_PATHS.includes(path)) {
      const send = res.json.bind(res);
      res.json = data => {
        if (!data?.token) return send(data);
        const seen = { last_login: new Date(), ...(path === '/api/otp/login' ? { email_verified: 1 } : {}) };
        setProfile(data.user.id, seen).catch(error => console.error('Last login error:', error.message));
        return send(moveToCookie(req, res, data));
      };
    }
    let user = null;
    try { user = jwt.verify((req.headers.authorization || '').replace(/^Bearer\s+/i, ''), process.env.JWT_SECRET); } catch { /* not logged in */ }
    if (user && user.iat < Number((await profileOf(user.id)).logout_all_at)) return res.status(401).json({ message: 'Please log in again' });
    next();
  } catch (error) {
    console.error('Session error:', error.message);
    res.status(500).json({ message: 'Something went wrong' });
  }
}

// rules for email sign-up: terms accepted and a real Indian mobile number
export function checkAccount(req, res, next) {
  const b = req.body || {};
  if (b.terms !== true) return res.status(400).json({ message: 'Please accept the Terms and Privacy Policy' });
  if (!/^[6-9]\d{9}$/.test(String(b.phone || ''))) return res.status(400).json({ message: 'Enter a 10 digit mobile number' });
  res.on('finish', () => {
    if (res.statusCode !== 201 || !mailReady()) return;
    pool.execute('SELECT id FROM users WHERE email = ?', [String(b.email).trim().toLowerCase()])
      .then(([rows]) => rows[0] && setProfile(rows[0].id, { email_verified: 1 }))
      .catch(error => console.error('Verify flag error:', error.message));
  });
  next();
}

async function mailEnquiry(req) {
  const b = req.body || {};
  const [[home]] = await pool.execute('SELECT p.title, u.id, u.email FROM properties p JOIN users u ON u.id = p.user_id WHERE p.id = ?', [b.property_id]);
  if (home && (await profileOf(home.id)).notify_enquiry) {
    await sendMail(home.email, 'New enquiry on GharJod', 'Someone asked about "' + home.title + '".\n\nName: ' + (b.name || '-') + '\nPhone: ' + (b.phone || '-') + '\nMessage: ' + (b.message || '-'));
  }
  let user = null;
  try { user = jwt.verify((req.headers.authorization || '').replace(/^Bearer\s+/i, ''), process.env.JWT_SECRET); } catch { return; }
  if (home && (await profileOf(user.id)).notify_copy) {
    const [[me]] = await pool.execute('SELECT email FROM users WHERE id = ?', [user.id]);
    if (me) await sendMail(me.email, 'Your GharJod enquiry was sent', 'We sent your enquiry about "' + home.title + '" to the lister.');
  }
}
export function notifyEnquiry(req, res, next) {
  res.on('finish', () => {
    if (res.statusCode === 201 && mailReady()) mailEnquiry(req).catch(error => console.error('Enquiry mail error:', error.message));
  });
  next();
}

// ---- Google sign-in ----
let certs = { at: 0, keys: [] };
async function verifyGoogle(credential) {
  const kid = jwt.decode(String(credential || ''), { complete: true })?.header?.kid;
  if (!kid) throw new Error('not a Google token');
  if (Date.now() - certs.at > 3600000 || !certs.keys.some(k => k.kid === kid)) {
    const body = await (await fetch('https://www.googleapis.com/oauth2/v3/certs')).json();
    certs = { at: Date.now(), keys: body.keys };
  }
  const key = certs.keys.find(k => k.kid === kid);
  if (!key) throw new Error('unknown signing key');
  const person = jwt.verify(credential, crypto.createPublicKey({ key, format: 'jwk' }), {
    algorithms: ['RS256'], audience: process.env.GOOGLE_CLIENT_ID, issuer: ['https://accounts.google.com', 'accounts.google.com']
  });
  if (!person.email || !person.email_verified) throw new Error('email is not verified');
  return person;
}

const limit = (max, message) => rateLimit({ windowMs: 15 * 60 * 1000, limit: max, message: { message } });
const safe = handler => (req, res) => handler(req, res).catch(error => {
  console.error('Account error:', error.message);
  res.status(500).json({ message: 'Something went wrong. Please try again.' });
});
export const accountRoutes = Router();

accountRoutes.get('/config', (req, res) => res.json({ googleClientId: process.env.GOOGLE_CLIENT_ID || null }));

accountRoutes.post('/google', limit(20, 'Too many attempts. Try again in 15 minutes.'), safe(async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID) return res.status(503).json({ message: 'Google sign-in is not set up yet' });
  const { credential, password, role, terms } = req.body || {};
  let person;
  try { person = await verifyGoogle(credential); }
  catch (error) {
    console.error('Google sign-in error:', error.message);
    return res.status(401).json({ message: 'Google sign-in failed. Please try again.' });
  }
  await table();
  const email = person.email.toLowerCase();
  const picture = /^https:\/\//.test(person.picture || '') && person.picture.length <= 255 ? person.picture : null;
  let [[user]] = await pool.execute('SELECT u.* FROM users u JOIN user_profile p ON p.user_id = u.id WHERE p.google_sub = ?', [person.sub]);
  if (!user) {
    [[user]] = await pool.execute('SELECT * FROM users WHERE email = ?', [email]);
    if (user) {
      const known = await profileOf(user.id);
      // an account whose email was never proved could belong to someone else, so ask for its password once
      if (!known.email_verified && !(typeof password === 'string' && await bcrypt.compare(password, user.password_hash))) {
        return res.status(409).json({ link: true, message: password ? 'Wrong password' : 'An account with this email already exists. Enter its password once to connect Google.' });
      }
    } else {
      if (terms !== true) return res.status(400).json({ signup: true, message: 'No account yet. Open Register, accept the Terms and continue with Google.' });
      const name = String(person.name || email.split('@')[0]).slice(0, 120);
      const kind = role === 'agent' ? 'agent' : 'customer';
      const hash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12);
      const [made] = await pool.execute('INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, NULL, ?, ?)', [name, email, hash, kind]);
      user = { id: made.insertId, name, email, role: kind, password_hash: hash };
      await setProfile(user.id, { has_password: 0 });
    }
  }
  if (user.role === 'admin') return res.status(403).json({ message: 'Admin accounts use email and password' });
  const current = await profileOf(user.id);
  await setProfile(user.id, { google_sub: person.sub, email_verified: 1, picture: current.picture || picture });
  const token = jwt.sign({ v: user.password_hash.slice(-12), id: user.id, role: user.role, name: user.name }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
}));

accountRoutes.post('/logout', (req, res) => {
  res.clearCookie(COOKIE, cookieOptions(req));
  res.json({ message: 'Logged out' });
});

accountRoutes.get('/me', auth, safe(async (req, res) => {
  const [[user]] = await pool.execute('SELECT id, name, email, phone, role, created_at FROM users WHERE id = ?', [req.user.id]);
  if (!user) return res.status(404).json({ message: 'User not found' });
  const p = await profileOf(user.id);
  res.json({
    userId: 'GJ-' + String(user.id).padStart(6, '0'), name: user.name, email: user.email, phone: user.phone || '', role: user.role,
    createdAt: user.created_at, lastLogin: p.last_login, picture: p.picture, google: Boolean(p.google_sub), hasPassword: Boolean(p.has_password),
    emailVerified: Boolean(p.email_verified), notifyEnquiry: Boolean(p.notify_enquiry), notifyCopy: Boolean(p.notify_copy), mail: mailReady()
  });
}));

accountRoutes.put('/notifications', auth, safe(async (req, res) => {
  await setProfile(req.user.id, { notify_enquiry: req.body?.notifyEnquiry ? 1 : 0, notify_copy: req.body?.notifyCopy ? 1 : 0 });
  res.json({ message: 'Notification settings saved' });
}));

accountRoutes.post('/photo', auth, limit(10, 'Too many uploads. Try again later.'),
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '1mb' }), safe(async (req, res) => {
    const b = req.body;
    let ext = null;
    if (Buffer.isBuffer(b) && b.length > 12) {
      if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) ext = 'jpg';
      else if (b.toString('hex', 0, 4) === '89504e47') ext = 'png';
      else if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') ext = 'webp';
    }
    if (!ext) return res.status(400).json({ message: 'Choose a JPG, PNG or WEBP photo' });
    const old = (await profileOf(req.user.id)).picture;
    const name = crypto.randomUUID() + '.' + ext;
    await savePhoto(name, b);
    await setProfile(req.user.id, { picture: '/uploads/' + name });
    if (old?.startsWith('/uploads/')) await pool.execute('DELETE FROM photos WHERE name = ?', [old.slice(9)]);
    res.status(201).json({ picture: '/uploads/' + name, message: 'Profile photo updated' });
  }));

accountRoutes.post('/logout-all', auth, safe(async (req, res) => {
  await setProfile(req.user.id, { logout_all_at: Math.floor(Date.now() / 1000) + 1 });
  res.clearCookie(COOKIE, cookieOptions(req));
  res.json({ message: 'Logged out from all devices' });
}));

accountRoutes.delete('/', auth, limit(5, 'Too many attempts. Try again later.'), safe(async (req, res) => {
  const id = req.user.id;
  const [[user]] = await pool.execute('SELECT email, role, password_hash, phone FROM users WHERE id = ?', [id]);
  if (!user) return res.status(404).json({ message: 'User not found' });
  if (user.role === 'admin') return res.status(403).json({ message: 'The admin account cannot be deleted here' });
  if (req.body?.confirm !== 'DELETE') return res.status(400).json({ message: 'Type DELETE to confirm' });
  const p = await profileOf(id);
  if (p.has_password) {
    if (!(await bcrypt.compare(String(req.body?.password || ''), user.password_hash))) return res.status(400).json({ message: 'Password is wrong' });
  } else if (Date.now() / 1000 - req.user.iat > 600) {
    return res.status(400).json({ message: 'For safety, log out, sign in with Google again, then delete within 10 minutes' });
  }
  const db = await pool.getConnection();
  // some tables are created only when their feature is first used
  const run = (sql, values) => db.execute(sql, values).catch(error => { if (error.errno !== 1146) throw error; });
  try {
    await db.beginTransaction();
    const mine = 'SELECT id FROM properties WHERE user_id = ?';
    for (const name of ['property_details', 'property_emi', 'listing_reports']) await run('DELETE FROM ' + name + ' WHERE property_id IN (' + mine + ')', [id]);
    await run('DELETE FROM properties WHERE user_id = ?', [id]);
    await run('DELETE FROM enquiries WHERE user_id = ?', [id]);
    for (const name of ['agent_business', 'agent_plans', 'agent_verified', 'password_resets', 'user_profile']) await run('DELETE FROM ' + name + ' WHERE user_id = ?', [id]);
    await run('DELETE FROM otp_codes WHERE email = ?', [user.email]);
    if (p.picture?.startsWith('/uploads/')) await run('DELETE FROM photos WHERE name = ?', [p.picture.slice(9)]);
    await run('DELETE FROM users WHERE id = ?', [id]);
    await db.commit();
  } catch (error) { await db.rollback(); throw error; }
  finally { db.release(); }
  res.clearCookie(COOKIE, cookieOptions(req));
  res.json({ message: 'Your account was deleted' });
}));
