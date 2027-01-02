import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { pool } from '../db.js';
import { auth, lister } from '../middleware/auth.js';

const router = Router();
const AMENITIES = ['Parking', 'Lift', 'Security', 'Power backup', 'Water supply', 'Gym', 'Swimming pool', 'Garden', 'Play area', 'CCTV'];
const FURNISHING = ['', 'Unfurnished', 'Semi-furnished', 'Fully furnished'];
const PHOTO = /^https?:\/\/[^\s"'<>]+\/uploads\/[0-9a-f-]{36}\.(jpg|png|webp)$/;

let ready;
const setup = () => (ready ||= pool.execute('CREATE TABLE IF NOT EXISTS property_details (property_id INT PRIMARY KEY, photos TEXT, amenities TEXT, furnishing VARCHAR(30), views INT NOT NULL DEFAULT 0)')
  .catch(error => { ready = null; throw error; }));
const safe = handler => async (req, res) => {
  try { await setup(); await handler(req, res); }
  catch (error) { console.error('Details error:', error.message); res.status(500).json({ message: 'Something went wrong' }); }
};
const viewer = req => {
  try { return jwt.verify((req.headers.authorization || '').replace(/^Bearer\s+/i, ''), process.env.JWT_SECRET); }
  catch { return null; }
};
const find = async id => (await pool.execute('SELECT user_id, status FROM properties WHERE id = ?', [Number(id) || 0]))[0][0];

router.get('/:id', safe(async (req, res) => {
  const listing = await find(req.params.id);
  const user = viewer(req);
  if (!listing || (listing.status !== 'approved' && user?.id !== listing.user_id && user?.role !== 'admin')) return res.status(404).json({ message: 'Listing not found' });
  const [[row]] = await pool.execute('SELECT * FROM property_details WHERE property_id = ?', [req.params.id]);
  res.json({ photos: JSON.parse(row?.photos || '[]'), amenities: JSON.parse(row?.amenities || '[]'), furnishing: row?.furnishing || '', views: row?.views || 0 });
}));

router.post('/:id/view', rateLimit({ windowMs: 15 * 60 * 1000, limit: 100 }), safe(async (req, res) => {
  const listing = await find(req.params.id);
  if (listing?.status === 'approved') await pool.execute('INSERT INTO property_details (property_id, views) VALUES (?, 1) ON DUPLICATE KEY UPDATE views = views + 1', [req.params.id]);
  res.json({ ok: true });
}));

router.put('/:id', auth, lister, safe(async (req, res) => {
  const listing = await find(req.params.id);
  if (!listing || listing.user_id !== req.user.id) return res.status(404).json({ message: 'Listing not found' });
  const { photos, amenities, furnishing } = req.body || {};
  if (!Array.isArray(photos) || photos.length > 6 || !photos.every(p => typeof p === 'string' && PHOTO.test(p))) return res.status(400).json({ message: 'Upload up to 6 photos' });
  if (!Array.isArray(amenities) || !amenities.every(a => AMENITIES.includes(a)) || !FURNISHING.includes(furnishing)) return res.status(400).json({ message: 'Check the amenities and furnishing' });
  const [[old]] = await pool.execute('SELECT photos FROM property_details WHERE property_id = ?', [req.params.id]);
  const list = JSON.stringify(photos);
  await pool.execute('INSERT INTO property_details (property_id, photos, amenities, furnishing) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE photos = VALUES(photos), amenities = VALUES(amenities), furnishing = VALUES(furnishing)',
    [req.params.id, list, JSON.stringify([...new Set(amenities)]), furnishing]);
  // new photos must be checked by the admin again
  const changed = list !== (old?.photos || '[]');
  if (changed) await pool.execute("UPDATE properties SET status = 'pending' WHERE id = ?", [req.params.id]);
  res.json({ message: changed ? 'Saved. New photos need admin approval.' : 'Saved' });
}));

export default router;
