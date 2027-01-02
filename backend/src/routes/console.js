import { Router } from 'express';
import { pool } from '../db.js';
import { auth, admin } from '../middleware/auth.js';

const router = Router();
const RANK = { manager: 1, admin: 2, super: 3 };
let ready;
const setup = () => (ready ||= (async () => {
  for (const sql of [
    'CREATE TABLE IF NOT EXISTS admin_grades (user_id INT PRIMARY KEY, grade VARCHAR(10) NOT NULL)',
    'CREATE TABLE IF NOT EXISTS admin_log (id INT AUTO_INCREMENT PRIMARY KEY, admin_name VARCHAR(120), what VARCHAR(250), created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)',
    'CREATE TABLE IF NOT EXISTS agent_verified (user_id INT PRIMARY KEY, rera VARCHAR(40))'
  ]) await pool.execute(sql);
})().catch(error => { ready = null; throw error; }));

// an admin without a saved grade is a Super Admin
const handle = (need, work) => [auth, admin, async (req, res) => {
  try {
    await setup();
    const [[row]] = await pool.execute('SELECT grade FROM admin_grades WHERE user_id = ?', [req.user.id]);
    req.grade = row?.grade || 'super';
    if (RANK[req.grade] < RANK[need]) return res.status(403).json({ message: 'Your admin level does not allow this' });
    await work(req, res);
  } catch (error) { console.error('Console error:', error.message); res.status(500).json({ message: 'Something went wrong' }); }
}];
const log = (req, what) => pool.execute('INSERT INTO admin_log (admin_name, what) VALUES (?, ?)', [req.user.name || 'Admin', what]);
const rows = async sql => (await pool.execute(sql))[0];

router.get('/data', handle('manager', async (req, res) => {
  const properties = await rows('SELECT p.id, p.title, p.location, p.purpose, p.property_type, p.price, p.status, p.created_at, u.name AS owner FROM properties p LEFT JOIN users u ON u.id = p.user_id ORDER BY p.id DESC LIMIT 500');
  const users = await rows('SELECT u.id, u.name, u.email, u.phone, u.role, u.created_at, g.grade, v.user_id IS NOT NULL AS verified FROM users u LEFT JOIN admin_grades g ON g.user_id = u.id LEFT JOIN agent_verified v ON v.user_id = u.id ORDER BY u.id DESC LIMIT 500');
  const activity = await rows('SELECT * FROM admin_log ORDER BY id DESC LIMIT 100');
  const [enquiries] = await rows('SELECT COUNT(*) AS n FROM enquiries');
  const reports = await rows('SELECT COUNT(*) AS n FROM listing_reports').then(r => r[0].n).catch(() => 0);
  res.json({ me: { id: req.user.id, grade: req.grade }, properties, users, activity, enquiries: enquiries.n, reports });
}));

router.put('/properties/:id', handle('manager', async (req, res) => {
  const { status } = req.body || {};
  if (!['approved', 'rejected', 'pending'].includes(status)) return res.status(400).json({ message: 'Unknown status' });
  await pool.execute('UPDATE properties SET status = ? WHERE id = ?', [status, req.params.id]);
  await log(req, 'Marked property #' + Number(req.params.id) + ' ' + status);
  res.json({ ok: true });
}));

router.delete('/properties/:id', handle('admin', async (req, res) => {
  await pool.execute('DELETE FROM properties WHERE id = ?', [req.params.id]);
  await log(req, 'Deleted property #' + Number(req.params.id));
  res.json({ ok: true });
}));

router.put('/users/:id', handle('admin', async (req, res) => {
  const id = Number(req.params.id);
  const { role, grade, verified } = req.body || {};
  const [[user]] = await pool.execute('SELECT role FROM users WHERE id = ?', [id]);
  if (!user) return res.status(404).json({ message: 'User not found' });
  if (verified !== undefined) {
    await pool.execute(verified ? 'INSERT IGNORE INTO agent_verified (user_id) VALUES (?)' : 'DELETE FROM agent_verified WHERE user_id = ?', [id]);
    await log(req, (verified ? 'Verified' : 'Removed badge of') + ' agent #' + id);
    return res.json({ ok: true });
  }
  if (id === req.user.id) return res.status(400).json({ message: 'You cannot change your own access' });
  if ((role === 'admin' || user.role === 'admin' || grade) && req.grade !== 'super') return res.status(403).json({ message: 'Only a Super Admin can manage admins' });
  if (role) {
    if (!['customer', 'agent', 'admin'].includes(role)) return res.status(400).json({ message: 'Unknown role' });
    await pool.execute('UPDATE users SET role = ? WHERE id = ?', [role, id]);
    // a new admin starts with the lowest level
    if (role === 'admin') await pool.execute("REPLACE INTO admin_grades (user_id, grade) VALUES (?, 'manager')", [id]);
    await log(req, 'Changed user #' + id + ' to ' + role);
  } else if (RANK[grade] && user.role === 'admin') {
    await pool.execute('REPLACE INTO admin_grades (user_id, grade) VALUES (?, ?)', [id, grade]);
    await log(req, 'Set admin #' + id + ' to ' + grade);
  } else return res.status(400).json({ message: 'Nothing to change' });
  res.json({ ok: true });
}));

export default router;
