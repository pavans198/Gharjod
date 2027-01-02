import { Router } from 'express';
import { pool } from '../db.js';
import { auth, admin, agent, lister } from '../middleware/auth.js';

const router = Router();
const STATUS = ['New', 'Called', 'Visit fixed', 'Closed'];
let ready;
const setup = () => (ready ||= (async () => {
  await pool.execute('CREATE TABLE IF NOT EXISTS agent_verified (user_id INT PRIMARY KEY, rera VARCHAR(40))');
  await pool.execute('CREATE TABLE IF NOT EXISTS lead_status (enquiry_id INT PRIMARY KEY, status VARCHAR(20) NOT NULL)');
})().catch(error => { ready = null; throw error; }));
const safe = handler => async (req, res) => {
  try { await setup(); await handler(req, res); }
  catch (error) { console.error('Trust error:', error.message); res.status(500).json({ message: 'Something went wrong' }); }
};

router.get('/badge/:propertyId', safe(async (req, res) => {
  const [rows] = await pool.execute('SELECT v.rera FROM properties p JOIN agent_verified v ON v.user_id = p.user_id WHERE p.id = ? AND p.status = ?', [Number(req.params.propertyId) || 0, 'approved']);
  res.json({ verified: rows.length > 0, rera: rows[0]?.rera || '' });
}));

router.get('/agents', auth, admin, safe(async (req, res) => {
  const [rows] = await pool.execute("SELECT u.id, u.name, u.email, u.phone, v.user_id IS NOT NULL AS verified, v.rera FROM users u LEFT JOIN agent_verified v ON v.user_id = u.id WHERE u.role = 'agent' ORDER BY u.name");
  res.json(rows);
}));

router.put('/agents/:id', auth, admin, safe(async (req, res) => {
  if (!req.body?.verified) await pool.execute('DELETE FROM agent_verified WHERE user_id = ?', [req.params.id]);
  else await pool.execute('REPLACE INTO agent_verified (user_id, rera) VALUES (?, ?)', [req.params.id, String(req.body.rera || '').trim().slice(0, 40)]);
  res.json({ message: 'Saved' });
}));

router.get('/leads', auth, lister, safe(async (req, res) => {
  const [rows] = await pool.execute('SELECT s.enquiry_id, s.status FROM lead_status s JOIN enquiries e ON e.id = s.enquiry_id JOIN properties p ON p.id = e.property_id WHERE p.user_id = ?', [req.user.id]);
  res.json(rows);
}));

router.put('/leads/:id', auth, lister, safe(async (req, res) => {
  if (!STATUS.includes(req.body?.status)) return res.status(400).json({ message: 'Unknown status' });
  const [own] = await pool.execute('SELECT e.id FROM enquiries e JOIN properties p ON p.id = e.property_id WHERE e.id = ? AND p.user_id = ?', [Number(req.params.id) || 0, req.user.id]);
  if (!own.length) return res.status(404).json({ message: 'Enquiry not found' });
  await pool.execute('REPLACE INTO lead_status (enquiry_id, status) VALUES (?, ?)', [req.params.id, req.body.status]);
  res.json({ message: 'Saved' });
}));

export default router;
