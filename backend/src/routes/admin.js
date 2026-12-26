import { Router } from 'express';
import { pool } from '../db.js';
import { auth, admin } from '../middleware/auth.js';

const router = Router();

router.get('/stats', auth, admin, async (req, res) => {
  try {
    const [users] = await pool.execute('SELECT role, COUNT(*) AS total FROM users GROUP BY role');
    const [listings] = await pool.execute('SELECT status, COUNT(*) AS total FROM properties GROUP BY status');
    const [enquiries] = await pool.execute('SELECT COUNT(*) AS total FROM enquiries');
    const [recent] = await pool.execute('SELECT id, name, role, created_at FROM users ORDER BY created_at DESC LIMIT 5');
    res.json({ users, listings, enquiries: enquiries[0].total, recent });
  } catch (error) {
    console.error('Admin stats error:', error);
    res.status(500).json({ message: 'Could not load statistics' });
  }
});

export default router;
