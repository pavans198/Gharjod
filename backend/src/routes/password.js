import { Router } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { pool } from '../db.js';
import { mailReady, sendMail } from '../mailer.js';
import { setProfile } from '../account.js';

const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, message: { message: 'Too many attempts. Try again in 15 minutes.' } });
const hashOf = token => crypto.createHash('sha256').update(token).digest('hex');
const sent = { message: 'If that email is registered, a reset link has been sent.' };

let ready;
const table = () => (ready ||= pool.execute(
  'CREATE TABLE IF NOT EXISTS password_resets (user_id INT PRIMARY KEY, token_hash CHAR(64) NOT NULL, expires_at DATETIME NOT NULL, FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)'
).catch(error => { ready = null; throw error; }));

async function deliver(to, link) {
  if (mailReady()) return sendMail(to, 'Reset your GharJod password', 'Open this link within 30 minutes to set a new password:\n\n' + link + '\n\nIf you did not ask for this, ignore this email.');
  const { SMTP_USER, SMTP_PASS, SMTP_HOST, SMTP_PORT, NODE_ENV } = process.env;
  if (!SMTP_USER || !SMTP_PASS) {
    if (NODE_ENV === 'production') console.error('Reset email not sent: SMTP_USER and SMTP_PASS are missing');
    else console.log('Password reset link (email is not set up yet): ' + link);
    return;
  }
  const { default: nodemailer } = await import('nodemailer');
  const port = Number(SMTP_PORT || 465);
  const mail = nodemailer.createTransport({ host: SMTP_HOST || 'smtp.gmail.com', port, secure: port === 465, auth: { user: SMTP_USER, pass: SMTP_PASS } });
  await mail.sendMail({
    from: 'GharJod <' + SMTP_USER + '>',
    to,
    subject: 'Reset your GharJod password',
    text: 'Open this link within 30 minutes to set a new password:\n\n' + link + '\n\nIf you did not ask for this, ignore this email.'
  });
}

router.post('/forgot', limiter, async (req, res) => {
  if (process.env.NODE_ENV === 'production' && !(process.env.SMTP_USER && process.env.SMTP_PASS) && !mailReady()) {
    return res.status(503).json({ message: 'Password reset by email is not available yet. Write to gharjodd@gmail.com and we will help you.' });
  }
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    await table();
    const [rows] = await pool.execute('SELECT id, email FROM users WHERE email = ?', [email]);
    if (rows.length) {
      const token = crypto.randomBytes(32).toString('hex');
      await pool.execute(
        'REPLACE INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 MINUTE))',
        [rows[0].id, hashOf(token)]);
      const site = process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173';
      // not awaited, so the reply takes the same time for unknown emails
      deliver(rows[0].email, site + '/?reset=' + token).catch(error => console.error('Reset email error:', error.message));
    }
    res.json(sent);
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ message: 'Something went wrong' });
  }
});

router.post('/reset', limiter, async (req, res) => {
  try {
    const { token, password } = req.body || {};
    if (typeof password !== 'string' || password.length < 8 || password.length > 72 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      return res.status(400).json({ message: 'Password needs 8 or more characters with letters and numbers' });
    }
    await table();
    const hashed = hashOf(String(token || ''));
    const [rows] = await pool.execute('SELECT user_id FROM password_resets WHERE token_hash = ? AND expires_at > NOW()', [hashed]);
    if (!rows.length) return res.status(400).json({ message: 'This link is invalid or has expired' });
    // delete first: a link works only once
    const [used] = await pool.execute('DELETE FROM password_resets WHERE token_hash = ?', [hashed]);
    if (!used.affectedRows) return res.status(400).json({ message: 'This link has already been used' });
    await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(password, 12), rows[0].user_id]);
    await setProfile(rows[0].user_id, { has_password: 1, email_verified: 1 });
    res.json({ message: 'Password changed. You can log in now.' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ message: 'Something went wrong' });
  }
});

export default router;
