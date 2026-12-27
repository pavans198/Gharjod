import { Router } from 'express';
import crypto from 'crypto';
import { pool } from '../db.js';
import { auth } from '../middleware/auth.js';

const router = Router();
const price = () => Number(process.env.FEATURE_PRICE || 499);
const online = () => Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

let ready;
const setup = () => (ready ||= (async () => {
  try { await pool.execute('ALTER TABLE properties ADD COLUMN featured_until DATETIME NULL'); }
  catch (error) { if (error.code !== 'ER_DUP_FIELDNAME') throw error; }
  await pool.execute('CREATE TABLE IF NOT EXISTS featured_payments (order_id VARCHAR(64) PRIMARY KEY, property_id INT NOT NULL, user_id INT NOT NULL, amount INT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, paid_at DATETIME NULL)');
})().catch(error => { ready = null; throw error; }));
setup().catch(error => console.error('Featured setup error:', error.message));

const extend = id => pool.execute('UPDATE properties SET featured_until = DATE_ADD(GREATEST(COALESCE(featured_until, NOW()), NOW()), INTERVAL 30 DAY) WHERE id = ?', [id]);
const safe = handler => async (req, res) => {
  try { await setup(); await handler(req, res); }
  catch (error) { console.error('Featured error:', error.message); res.status(500).json({ message: 'Something went wrong' }); }
};
const only = role => (req, res, next) => req.user.role === role ? next() : res.status(403).json({ message: 'Not allowed' });

router.get('/mine', auth, safe(async (req, res) => {
  const { role, id } = req.user;
  if (role !== 'agent' && role !== 'admin') return res.status(403).json({ message: 'Not allowed' });
  const base = 'SELECT id, title, location, featured_until FROM properties WHERE status = ?';
  const [rows] = role === 'admin'
    ? await pool.execute(base + ' ORDER BY created_at DESC', ['approved'])
    : await pool.execute(base + ' AND user_id = ? ORDER BY created_at DESC', ['approved', id]);
  res.json({ rows, price: price(), online: online() });
}));

router.post('/order', auth, only('agent'), safe(async (req, res) => {
  if (!online()) return res.status(400).json({ message: 'Online payment is not set up yet' });
  const propertyId = Number(req.body?.propertyId);
  const [own] = await pool.execute('SELECT id FROM properties WHERE id = ? AND user_id = ? AND status = ?', [propertyId || 0, req.user.id, 'approved']);
  if (!own.length) return res.status(404).json({ message: 'Listing not found' });
  const key = process.env.RAZORPAY_KEY_ID;
  const reply = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + Buffer.from(key + ':' + process.env.RAZORPAY_KEY_SECRET).toString('base64') },
    body: JSON.stringify({ amount: price() * 100, currency: 'INR', payment_capture: 1 })
  });
  const order = await reply.json();
  if (!reply.ok) throw new Error(order.error?.description || 'Razorpay order failed');
  await pool.execute('INSERT INTO featured_payments (order_id, property_id, user_id, amount) VALUES (?, ?, ?, ?)', [order.id, propertyId, req.user.id, price()]);
  res.json({ orderId: order.id, amount: order.amount, key });
}));

router.post('/verify', auth, only('agent'), safe(async (req, res) => {
  const { razorpay_order_id: order, razorpay_payment_id: payment, razorpay_signature: signature } = req.body || {};
  if (!online()) return res.status(400).json({ message: 'Online payment is not set up yet' });
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(order + '|' + payment).digest('hex');
  const given = String(signature || '');
  if (given.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected))) {
    return res.status(400).json({ message: 'Payment could not be verified' });
  }
  const [rows] = await pool.execute('SELECT property_id FROM featured_payments WHERE order_id = ? AND user_id = ?', [order, req.user.id]);
  if (!rows.length) return res.status(404).json({ message: 'Order not found' });
  const [used] = await pool.execute('UPDATE featured_payments SET paid_at = NOW() WHERE order_id = ? AND paid_at IS NULL', [order]);
  if (used.affectedRows) await extend(rows[0].property_id);
  res.json({ message: 'Payment done. Your listing is now featured.' });
}));

router.patch('/:id', auth, only('admin'), safe(async (req, res) => {
  if (req.body?.remove) await pool.execute('UPDATE properties SET featured_until = NULL WHERE id = ?', [req.params.id]);
  else await extend(req.params.id);
  res.json({ message: 'Saved' });
}));

export default router;
