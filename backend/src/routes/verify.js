import { Router } from 'express';
import crypto from 'crypto';
import { pool } from '../db.js';
import { auth, admin } from '../middleware/auth.js';

const router = Router();
let ready;
const setup = () => (ready ||= pool.execute('CREATE TABLE IF NOT EXISTS phone_verified (user_id INT PRIMARY KEY, phone VARCHAR(20) NOT NULL, verified_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)')
  .catch(error => { ready = null; throw error; }));
const safe = work => async (req, res) => {
  try { await setup(); await work(req, res); }
  catch (error) { console.error('Verify error:', error.message); res.status(500).json({ message: 'Something went wrong' }); }
};
// the code changes if the number changes
const codeFor = (id, phone) => String(parseInt(crypto.createHmac('sha256', process.env.JWT_SECRET).update('wa:' + id + ':' + phone).digest('hex').slice(0, 8), 16) % 900000 + 100000);

router.get('/badges', safe(async (req, res) => {
  const [rows] = await pool.execute("SELECT p.id FROM properties p JOIN users u ON u.id = p.user_id JOIN phone_verified v ON v.user_id = u.id AND v.phone = u.phone WHERE p.status = 'approved'");
  res.json(rows.map(r => r.id));
}));

router.get('/mine', auth, safe(async (req, res) => {
  const [[u]] = await pool.execute('SELECT u.phone, v.phone AS done FROM users u LEFT JOIN phone_verified v ON v.user_id = u.id WHERE u.id = ?', [req.user.id]);
  if (!u?.phone) return res.json({});
  res.json({ phone: u.phone, verified: u.done === u.phone, code: codeFor(req.user.id, u.phone) });
}));

router.post('/phone', auth, safe(async (req, res) => {
  const phone = String(req.body?.phone || '').trim();
  if (!/^[6-9]\d{9}$/.test(phone)) return res.status(400).json({ message: 'Enter a 10 digit mobile number' });
  const [taken] = await pool.execute('SELECT id FROM users WHERE phone = ? AND id <> ?', [phone, req.user.id]);
  if (taken.length) return res.status(409).json({ message: 'This number is on another account' });
  await pool.execute('UPDATE users SET phone = ? WHERE id = ?', [phone, req.user.id]);
  res.json({ ok: true });
}));

router.get('/pending', auth, admin, safe(async (req, res) => {
  const [rows] = await pool.execute("SELECT u.id, u.name, u.phone FROM users u LEFT JOIN phone_verified v ON v.user_id = u.id AND v.phone = u.phone WHERE v.user_id IS NULL AND u.phone <> '' AND EXISTS (SELECT 1 FROM properties p WHERE p.user_id = u.id)");
  res.json(rows.map(u => ({ ...u, code: codeFor(u.id, u.phone) })));
}));

router.put('/:id', auth, admin, safe(async (req, res) => {
  const [[u]] = await pool.execute('SELECT phone FROM users WHERE id = ?', [req.params.id]);
  if (!u?.phone || u.phone !== req.body?.phone) return res.status(409).json({ message: 'The number has changed. Refresh the list.' });
  await pool.execute('REPLACE INTO phone_verified (user_id, phone) VALUES (?, ?)', [req.params.id, u.phone]);
  res.json({ ok: true });
}));

export default router;
