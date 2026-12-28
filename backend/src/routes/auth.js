
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';

const router = Router();

// REGISTER: Customer / Agent
router.post('/register', async (req, res) => {
  try {
    const { name, email, phone, password, role } = req.body || {};

    if (
      typeof name !== 'string' ||
      !name.trim() ||
      typeof email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      email.trim().length > 254 ||
      typeof password !== 'string' ||
      password.length < 8
    ) {
      return res.status(400).json({
        message: 'Name, email and password (8+ characters) required'
      });
    }

    // Admin registration is never allowed
    if (role && !['customer', 'agent'].includes(role)) {
      return res.status(400).json({
        message: 'Invalid registration role'
      });
    }

    const selectedRole = role || 'customer';
    const normalizedEmail = email.trim().toLowerCase();

    const hash = await bcrypt.hash(password, 12);

    const [result] = await pool.execute(
      `INSERT INTO users
       (name, email, phone, password_hash, role)
       VALUES (?, ?, ?, ?, ?)`,
      [
        name.trim(),
        normalizedEmail,
        phone?.trim() || null,
        hash,
        selectedRole
      ]
    );

    res.status(201).json({
      message: 'Account created successfully',
      id: result.insertId,
      role: selectedRole
    });

  } catch (error) {
    console.error('Registration error:', error);

    res.status(error.code === 'ER_DUP_ENTRY' ? 409 : 500).json({
      message:
        error.code === 'ER_DUP_ENTRY'
          ? 'Email already registered'
          : 'Registration failed'
    });
  }
});

// LOGIN
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};

    const normalizedEmail =
      typeof email === 'string' ? email.trim().toLowerCase() : '';

    const [rows] = await pool.execute(
      'SELECT * FROM users WHERE email = ?',
      [normalizedEmail]
    );

    const user = rows[0];

    if (
      !user ||
      !(await bcrypt.compare(
        typeof password === 'string' ? password : '',
        user.password_hash
      ))
    ) {
      return res.status(401).json({
        message: 'Invalid email or password'
      });
    }

    const token = jwt.sign(
      {
        v: user.password_hash.slice(-12),
        id: user.id,
        role: user.role,
        name: user.name
      },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });

  } catch (error) {
    console.error('Login error:', error);

    res.status(500).json({
      message: 'Login failed'
    });
  }
});

export default router;

