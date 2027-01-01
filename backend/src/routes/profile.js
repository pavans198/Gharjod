import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { pool } from '../db.js';
import { auth } from '../middleware/auth.js';

const router = Router();
const passwordLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, message: { message: 'Too many attempts. Try again later.' } });
const fail = (res, error) => {
  console.error('Profile error:', error);
  res.status(500).json({ message: 'Something went wrong' });
};

router.get('/', auth, async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT name, email, phone, role FROM users WHERE id = ?', [req.user.id]);
    if (!rows.length) return res.status(404).json({ message: 'User not found' });
    res.json(rows[0]);
  } catch (error) { fail(res, error); }
});

router.put('/', auth, async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    const phone = String(req.body?.phone || '').trim();
    if (!name || name.length > 120) return res.status(400).json({ message: 'Name is required' });
    if (phone && !/^[6-9][0-9]{9}$/.test(phone)) return res.status(400).json({ message: 'Enter a 10 digit mobile number' });
    await pool.execute('UPDATE users SET name = ?, phone = ? WHERE id = ?', [name, phone || null, req.user.id]);
    res.json({ message: 'Profile saved' });
  } catch (error) { fail(res, error); }
});

router.put('/password', auth, passwordLimiter, async (req, res) => {
  try {
    const { current, next } = req.body || {};
    if (typeof current !== 'string' || typeof next !== 'string' || next.length < 8) {
      return res.status(400).json({ message: 'New password must be 8 or more characters' });
    }
    const [rows] = await pool.execute('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
    if (!rows.length || !(await bcrypt.compare(current, rows[0].password_hash))) {
      return res.status(400).json({ message: 'Current password is wrong' });
    }
    await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(next, 12), req.user.id]);
    res.json({ message: 'Password changed' });
  } catch (error) { fail(res, error); }
});

export default router;
