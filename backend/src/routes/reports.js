import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { pool } from '../db.js';
import { auth, admin } from '../middleware/auth.js';

const router = Router();
let ready;
const setup = () => (ready ||= pool.execute('CREATE TABLE IF NOT EXISTS listing_reports (id INT AUTO_INCREMENT PRIMARY KEY, property_id INT NOT NULL, reason VARCHAR(40) NOT NULL, details VARCHAR(500), created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)')
  .catch(error => { ready = null; throw error; }));
const safe = handler => async (req, res) => {
  try { await setup(); await handler(req, res); }
  catch (error) { console.error('Report error:', error.message); res.status(500).json({ message: 'Something went wrong' }); }
};
const limit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, message: { message: 'Too many reports. Try again later.' } });
const REASONS = ['Fake listing', 'Already sold or rented', 'Wrong price or details', 'Wrong phone number', 'Other'];

router.post('/', limit, safe(async (req, res) => {
  const id = Number(req.body?.propertyId);
  const reason = req.body?.reason;
  const details = String(req.body?.details || '').slice(0, 500);
  if (!Number.isInteger(id) || id < 1 || !REASONS.includes(reason)) return res.status(400).json({ message: 'Choose a reason' });
  const [found] = await pool.execute('SELECT id FROM properties WHERE id = ? AND status = ?', [id, 'approved']);
  if (!found.length) return res.status(404).json({ message: 'Listing not found' });
  await pool.execute('INSERT INTO listing_reports (property_id, reason, details) VALUES (?, ?, ?)', [id, reason, details]);
  res.status(201).json({ message: 'Thank you. We will check this listing.' });
}));

router.get('/', auth, admin, safe(async (req, res) => {
  const [rows] = await pool.execute('SELECT r.id, r.property_id, r.reason, r.details, r.created_at, p.title, p.location, p.status FROM listing_reports r LEFT JOIN properties p ON p.id = r.property_id ORDER BY r.created_at DESC LIMIT 100');
  res.json(rows);
}));

router.delete('/:id', auth, admin, safe(async (req, res) => {
  await pool.execute('DELETE FROM listing_reports WHERE id = ?', [req.params.id]);
  res.json({ message: 'Removed' });
}));

export default router;
