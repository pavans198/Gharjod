import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { pool } from '../db.js';
import { auth, admin } from '../middleware/auth.js';

const router = Router();
let ready;
const setup = () => (ready ||= (async () => {
  await pool.execute('CREATE TABLE IF NOT EXISTS buyer_wants (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(80) NOT NULL, phone VARCHAR(15) NOT NULL, purpose VARCHAR(10) NOT NULL, property_type VARCHAR(40) NOT NULL, area VARCHAR(80) NOT NULL, budget BIGINT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)');
  await pool.execute('CREATE TABLE IF NOT EXISTS agent_plans (user_id INT PRIMARY KEY, plan VARCHAR(20) NOT NULL, `until` DATETIME NOT NULL)');
})().catch(error => { ready = null; throw error; }));
const safe = handler => async (req, res) => {
  try { await setup(); await handler(req, res); }
  catch (error) { console.error('Wants error:', error.message); res.status(500).json({ message: 'Something went wrong' }); }
};
const limit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, message: { message: 'Too many requests. Try again later.' } });

router.post('/', limit, safe(async (req, res) => {
  const b = req.body || {};
  const name = String(b.name || '').trim().slice(0, 80);
  const phone = String(b.phone || '').trim();
  const area = String(b.area || '').trim().slice(0, 80);
  const type = String(b.type || '').trim().slice(0, 40);
  const budget = Math.round(Number(b.budget));
  if (!name || !area || !type || !/^[6-9]\d{9}$/.test(phone) || !['Buy', 'Rent'].includes(b.purpose) || !(budget > 0 && budget < 1e12)) return res.status(400).json({ message: 'Fill all fields with a 10 digit mobile number' });
  if (b.consent !== true) return res.status(400).json({ message: 'Tick the box to share your number with agents' });
  await pool.execute('INSERT INTO buyer_wants (name, phone, purpose, property_type, area, budget) VALUES (?, ?, ?, ?, ?, ?)', [name, phone, b.purpose, type, area, budget]);
  res.status(201).json({ message: 'Thank you. Agents will contact you.' });
}));

// full details only for the admin and agents with a paid plan
router.get('/', auth, safe(async (req, res) => {
  let allowed = req.user.role === 'admin';
  if (req.user.role === 'agent') {
    const launch = process.env.FREE_LAUNCH !== 'off';
    await pool.execute('CREATE TABLE IF NOT EXISTS agent_verified (user_id INT PRIMARY KEY, rera VARCHAR(40))');
    const [ok] = await pool.execute(launch ? 'SELECT user_id FROM agent_verified WHERE user_id = ?' : "SELECT user_id FROM agent_plans WHERE user_id = ? AND plan <> 'free' AND `until` > NOW()", [req.user.id]);
    allowed = ok.length > 0;
  } else if (!allowed) return res.status(403).json({ message: 'Agents only' });
  const [rows] = await pool.execute('SELECT * FROM buyer_wants WHERE created_at > DATE_SUB(NOW(), INTERVAL 60 DAY) ORDER BY id DESC LIMIT 100');
  res.json({ count: rows.length, rows: allowed ? rows : [] , locked: !allowed, need: process.env.FREE_LAUNCH !== 'off' ? 'verify' : 'plan' });
}));

router.delete('/:id', auth, admin, safe(async (req, res) => {
  await pool.execute('DELETE FROM buyer_wants WHERE id = ?', [req.params.id]);
  res.json({ message: 'Removed' });
}));

export default router;
