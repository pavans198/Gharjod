import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { auth, admin } from '../middleware/auth.js';

const router = Router();

// Submit enquiry: Guest or logged-in Customer
router.post('/', async (req, res) => {
  try {
    const { property_id, name, phone, email, message } = req.body || {};

    if (!property_id || !Number.isInteger(Number(property_id))) {
      return res.status(400).json({ message: 'Valid property is required' });
    }

    const [properties] = await pool.execute(
      'SELECT id FROM properties WHERE id = ? AND status = ?',
      [property_id, 'approved']
    );

    if (!properties.length) {
      return res.status(404).json({ message: 'Property unavailable' });
    }

    let userId = null;
    let enquiryName = name;
    let enquiryPhone = phone;
    let enquiryEmail = email || null;

    const authorization = req.headers.authorization || '';

    if (authorization.startsWith('Bearer ')) {
      let decoded;

      try {
        decoded = jwt.verify(
          authorization.slice(7),
          process.env.JWT_SECRET
        );
      } catch {
        return res.status(401).json({ message: 'Invalid or expired token' });
      }

      if (decoded.role !== 'customer') {
        return res.status(403).json({
          message: 'Only customers can submit logged-in enquiries'
        });
      }

      const [users] = await pool.execute(
        'SELECT id, name, email, phone FROM users WHERE id = ? AND role = ?',
        [decoded.id, 'customer']
      );

      if (!users.length) {
        return res.status(401).json({ message: 'Customer account not found' });
      }

      const customer = users[0];
      userId = customer.id;
      enquiryName = customer.name;
      enquiryPhone = customer.phone || phone;
      enquiryEmail = customer.email;
    }

    if (!enquiryName?.trim() || !enquiryPhone?.trim()) {
      return res.status(400).json({
        message: 'Name and phone are required'
      });
    }

    const [result] = await pool.execute(
      `INSERT INTO enquiries
       (property_id, user_id, name, phone, email, message)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        property_id,
        userId,
        enquiryName.trim(),
        enquiryPhone.trim(),
        enquiryEmail,
        message || null
      ]
    );

    res.status(201).json({
      message: 'Enquiry submitted successfully',
      id: result.insertId
    });

  } catch (error) {
    console.error('Enquiry submission error:', error);
    res.status(500).json({ message: 'Enquiry failed' });
  }
});

// Customer: View only own enquiries
router.get('/mine', auth, async (req, res) => {
  try {
    if (req.user.role !== 'customer') {
      return res.status(403).json({
        message: 'Customer access required'
      });
    }

    const [rows] = await pool.execute(
      `SELECT e.*, p.title AS property_title,
              p.location AS property_location
       FROM enquiries e
       JOIN properties p ON e.property_id = p.id
       WHERE e.user_id = ?
       ORDER BY e.created_at DESC`,
      [req.user.id]
    );

    res.json(rows);

  } catch (error) {
    console.error('Customer enquiries error:', error);
    res.status(500).json({ message: 'Could not load enquiries' });
  }
});

// Agent: enquiries for own properties
router.get('/agent', auth, async (req, res) => {
  try {
    if (!['agent', 'customer'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Property Agent access required' });
    }
    const [rows] = await pool.execute(
      `SELECT e.id, e.name, e.phone, e.email, e.message, e.created_at,
              p.title AS property_title
       FROM enquiries e
       JOIN properties p ON e.property_id = p.id
       WHERE p.user_id = ?
       ORDER BY e.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (error) {
    console.error('Agent enquiries error:', error);
    res.status(500).json({ message: 'Could not load enquiries' });
  }
});

// Admin: View all enquiries
router.get('/', auth, admin, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT e.*, p.title AS property_title
       FROM enquiries e
       JOIN properties p ON e.property_id = p.id
       ORDER BY e.created_at DESC`
    );

    res.json(rows);

  } catch (error) {
    console.error('Admin enquiries error:', error);
    res.status(500).json({ message: 'Could not load enquiries' });
  }
});

export default router;
