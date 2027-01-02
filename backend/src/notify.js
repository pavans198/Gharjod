import { pool } from './db.js';
import { mailReady, sendMail } from './mailer.js';
 
const site = () => process.env.SITE_URL || 'https://gharjod.onrender.com';
const quiet = work => work().catch(error => console.error('Notify error:', error.message));
 
// tells every admin that a listing is waiting
export function tellAdmins(req, res, next) {
  res.on('finish', () => {
    if (res.statusCode >= 300 || req.user?.role === 'admin' || !mailReady()) return;
    quiet(async () => {
      const [admins] = await pool.execute("SELECT email FROM users WHERE role = 'admin'");
      for (const a of admins) await sendMail(a.email, 'GharJod: a listing is waiting for approval', String(req.body?.title || 'A listing') + ' was submitted. Open the Admin Console to check it: ' + site());
    });
  });
  next();
}
 
// tells the owner or agent why a listing was rejected
export function tellRejected(id, reason) {
  if (!mailReady()) return;
  quiet(async () => {
    const [[row]] = await pool.execute('SELECT p.title, u.email FROM properties p JOIN users u ON u.id = p.user_id WHERE p.id = ?', [id]);
    if (row) await sendMail(row.email, 'GharJod: your listing was not approved', 'Your listing "' + row.title + '" was not approved.\n\nReason: ' + (reason || 'Not given') + '\n\nPlease correct it and submit it again: ' + site());
  });
}
