import { Router } from 'express';
import crypto from 'crypto';
import { pool } from '../db.js';
import { auth, admin, agent, lister } from '../middleware/auth.js';

const router = Router();
// change prices and listing limits here
const PLANS = { free: { name: 'Free', price: 0, limit: 2 }, silver: { name: 'Silver', price: 499, limit: 10 }, gold: { name: 'Gold', price: 1499, limit: 50 } };
// launch period: everything is free. Set FREE_LAUNCH=off to bring back paid plans
const launch = () => process.env.FREE_LAUNCH !== 'off';
const plans = () => (launch() ? { free: { name: 'Free', price: 0, limit: 100 } } : PLANS);
const online = () => Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

let ready;
const setup = () => (ready ||= (async () => {
  for (const sql of [
    'ALTER TABLE properties MODIFY property_type VARCHAR(60) NOT NULL',
    'CREATE TABLE IF NOT EXISTS agent_business (user_id INT PRIMARY KEY, business VARCHAR(80) NOT NULL)',
    'CREATE TABLE IF NOT EXISTS property_emi (property_id INT PRIMARY KEY, down_payment BIGINT NOT NULL, rate DECIMAL(5,2) NOT NULL, years INT NOT NULL)',
    'CREATE TABLE IF NOT EXISTS agent_plans (user_id INT PRIMARY KEY, plan VARCHAR(20) NOT NULL, `until` DATETIME NOT NULL)',
    'CREATE TABLE IF NOT EXISTS plan_payments (order_id VARCHAR(64) PRIMARY KEY, user_id INT NOT NULL, plan VARCHAR(20) NOT NULL, paid_at DATETIME NULL)'
  ]) await pool.execute(sql);
})().catch(error => { ready = null; throw error; }));
const safe = handler => async (req, res, next) => {
  try { await setup(); await handler(req, res, next); }
  catch (error) { console.error('Business error:', error.message); res.status(500).json({ message: 'Something went wrong' }); }
};
const planOf = async id => launch() ? 'free' : (await pool.execute('SELECT plan FROM agent_plans WHERE user_id = ? AND `until` > NOW()', [id]))[0][0]?.plan || 'free';
const used = async id => (await pool.execute("SELECT COUNT(*) AS n FROM properties WHERE user_id = ? AND status <> 'rejected'", [id]))[0][0].n;
const activate = (id, plan) => pool.execute('REPLACE INTO agent_plans (user_id, plan, `until`) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY))', [id, plan]);
const owns = async (propertyId, userId) => (await pool.execute('SELECT id FROM properties WHERE id = ? AND user_id = ?', [Number(propertyId) || 0, userId]))[0].length > 0;

const checkLimit = safe(async (req, res, next) => {
  const plan = plans()[await planOf(req.user.id)] || plans().free;
  if (await used(req.user.id) >= plan.limit) return res.status(403).json({ message: 'Your ' + plan.name + ' plan allows ' + plan.limit + ' listings. Choose a bigger plan.' });
  next();
});
export const planLimit = (req, res, next) => (req.method === 'POST' && req.path === '/' ? auth(req, res, () => lister(req, res, () => checkLimit(req, res, next))) : next());

router.get('/plans', (req, res) => res.json({ plans: plans(), online: online(), launch: launch() }));

router.get('/names', safe(async (req, res) => {
  const [rows] = await pool.execute("SELECT p.id, b.business FROM properties p JOIN agent_business b ON b.user_id = p.user_id WHERE p.status = 'approved'");
  res.json(rows);
}));

router.get('/me', auth, agent, safe(async (req, res) => {
  const [rows] = await pool.execute('SELECT business FROM agent_business WHERE user_id = ?', [req.user.id]);
  res.json({ business: rows[0]?.business || '', plan: await planOf(req.user.id), used: await used(req.user.id) });
}));

router.put('/me', auth, agent, safe(async (req, res) => {
  const business = String(req.body?.business || '').trim().slice(0, 80);
  if (business) await pool.execute('REPLACE INTO agent_business (user_id, business) VALUES (?, ?)', [req.user.id, business]);
  res.json({ message: 'Saved' });
}));

router.get('/emi/:id', safe(async (req, res) => {
  const [rows] = await pool.execute('SELECT down_payment, rate, years FROM property_emi WHERE property_id = ?', [Number(req.params.id) || 0]);
  res.json(rows[0] || {});
}));

router.put('/emi/:id', auth, lister, safe(async (req, res) => {
  const down = Math.round(Number(req.body?.down)), rate = Number(req.body?.rate), years = Math.round(Number(req.body?.years));
  if (!(down >= 0 && down < 1e12 && rate > 0 && rate <= 30 && years >= 1 && years <= 30)) return res.status(400).json({ message: 'Check down payment, interest and years' });
  if (!await owns(req.params.id, req.user.id)) return res.status(404).json({ message: 'Listing not found' });
  await pool.execute('REPLACE INTO property_emi (property_id, down_payment, rate, years) VALUES (?, ?, ?, ?)', [req.params.id, down, rate, years]);
  res.json({ message: 'Saved' });
}));

router.post('/order', auth, agent, safe(async (req, res) => {
  const plan = req.body?.plan;
  if (launch() || !['silver', 'gold'].includes(plan)) return res.status(400).json({ message: 'Choose a plan' });
  if (!online()) return res.status(400).json({ message: 'Online payment is not set up yet. Contact GharJod to activate your plan.' });
  const key = process.env.RAZORPAY_KEY_ID;
  const reply = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + Buffer.from(key + ':' + process.env.RAZORPAY_KEY_SECRET).toString('base64') },
    body: JSON.stringify({ amount: PLANS[plan].price * 100, currency: 'INR', payment_capture: 1 })
  });
  const order = await reply.json();
  if (!reply.ok) throw new Error(order.error?.description || 'Razorpay order failed');
  await pool.execute('INSERT INTO plan_payments (order_id, user_id, plan) VALUES (?, ?, ?)', [order.id, req.user.id, plan]);
  res.json({ orderId: order.id, amount: order.amount, key });
}));

router.post('/verify', auth, agent, safe(async (req, res) => {
  if (!online()) return res.status(400).json({ message: 'Online payment is not set up yet' });
  const { razorpay_order_id: order, razorpay_payment_id: payment, razorpay_signature: signature } = req.body || {};
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(order + '|' + payment).digest('hex');
  const given = String(signature || '');
  if (given.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected))) return res.status(400).json({ message: 'Payment could not be verified' });
  const [rows] = await pool.execute('SELECT plan FROM plan_payments WHERE order_id = ? AND user_id = ?', [order, req.user.id]);
  if (!rows.length) return res.status(404).json({ message: 'Order not found' });
  const [first] = await pool.execute('UPDATE plan_payments SET paid_at = NOW() WHERE order_id = ? AND paid_at IS NULL', [order]);
  if (first.affectedRows) await activate(req.user.id, rows[0].plan);
  res.json({ message: 'Payment done. Your plan is active for 30 days.' });
}));

router.get('/agents', auth, admin, safe(async (req, res) => {
  const [rows] = await pool.execute("SELECT u.id, u.name, u.email, IF(a.`until` > NOW(), a.plan, 'free') AS plan FROM users u LEFT JOIN agent_plans a ON a.user_id = u.id WHERE u.role = 'agent' ORDER BY u.name");
  res.json(rows);
}));

router.put('/agents/:id', auth, admin, safe(async (req, res) => {
  if (!PLANS[req.body?.plan]) return res.status(400).json({ message: 'Unknown plan' });
  await activate(req.params.id, req.body.plan);
  res.json({ message: 'Saved' });
}));

export default router;
