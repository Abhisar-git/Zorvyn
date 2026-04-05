const express = require('express');
const bcrypt = require('bcryptjs');
const { body, param, query } = require('express-validator');

const { all, get, run } = require('../db');
const { handleValidation } = require('../validators/common');
const { requireAuth, requireRole } = require('../middleware/auth');
const { nowIso } = require('../utils/time');

const router = express.Router();

router.use(requireAuth, requireRole('admin'));

router.post(
  '/',
  [
    body('fullName').isString().isLength({ min: 2 }).withMessage('Full name is required.'),
    body('email').isEmail().withMessage('Valid email is required.'),
    body('password').isString().isLength({ min: 6 }).withMessage('Password must be at least 6 characters.'),
    body('role')
      .optional()
      .isIn(['viewer', 'analyst', 'admin'])
      .withMessage('Role must be viewer, analyst, or admin.'),
    body('status')
      .optional()
      .isIn(['active', 'inactive'])
      .withMessage('Status must be active or inactive.'),
  ],
  handleValidation,
  async (req, res) => {
    const { fullName, email, password, role = 'viewer', status = 'active' } = req.body;

    const existing = await get('SELECT id FROM users WHERE email = ?', [email.toLowerCase()]);
    if (existing) {
      return res.status(409).json({ error: 'Email already in use.' });
    }

    const hashed = await bcrypt.hash(password, 10);
    const timestamp = nowIso();

    const result = await run(
      `INSERT INTO users (full_name, email, password_hash, role, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)` ,
      [fullName, email.toLowerCase(), hashed, role, status, timestamp, timestamp]
    );

    const user = await get(
      'SELECT id, full_name as fullName, email, role, status, created_at as createdAt FROM users WHERE id = ?',
      [result.id]
    );

    res.status(201).json({ user });
  }
);

router.get(
  '/',
  [
    query('status').optional().isIn(['active', 'inactive']),
    query('role').optional().isIn(['viewer', 'analyst', 'admin']),
  ],
  handleValidation,
  async (req, res) => {
    const filters = [];
    const params = [];

    if (req.query.status) {
      filters.push('status = ?');
      params.push(req.query.status);
    }

    if (req.query.role) {
      filters.push('role = ?');
      params.push(req.query.role);
    }

    const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

    const users = await all(
      `SELECT id, full_name as fullName, email, role, status, created_at as createdAt
       FROM users ${where} ORDER BY id DESC`,
      params
    );

    res.json({ users });
  }
);

router.get(
  '/:id',
  [param('id').isInt().withMessage('User id must be an integer.')],
  handleValidation,
  async (req, res) => {
    const user = await get(
      `SELECT id, full_name as fullName, email, role, status, created_at as createdAt
       FROM users WHERE id = ?`,
      [req.params.id]
    );

    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    res.json({ user });
  }
);

router.patch(
  '/:id',
  [
    param('id').isInt().withMessage('User id must be an integer.'),
    body('fullName').optional().isString().isLength({ min: 2 }),
    body('email').optional().isEmail(),
    body('password').optional().isString().isLength({ min: 6 }),
    body('role').optional().isIn(['viewer', 'analyst', 'admin']),
    body('status').optional().isIn(['active', 'inactive']),
  ],
  handleValidation,
  async (req, res) => {
    const user = await get('SELECT * FROM users WHERE id = ?', [req.params.id]);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const updates = {
      full_name: req.body.fullName ?? user.full_name,
      email: req.body.email ? req.body.email.toLowerCase() : user.email,
      role: req.body.role ?? user.role,
      status: req.body.status ?? user.status,
      password_hash: user.password_hash,
    };

    if (req.body.password) {
      updates.password_hash = await bcrypt.hash(req.body.password, 10);
    }

    if (req.body.email && req.body.email.toLowerCase() !== user.email) {
      const clash = await get('SELECT id FROM users WHERE email = ? AND id != ?', [updates.email, user.id]);
      if (clash) {
        return res.status(409).json({ error: 'Email already in use.' });
      }
    }

    await run(
      `UPDATE users SET full_name = ?, email = ?, password_hash = ?, role = ?, status = ?, updated_at = ? WHERE id = ?`,
      [
        updates.full_name,
        updates.email,
        updates.password_hash,
        updates.role,
        updates.status,
        nowIso(),
        user.id,
      ]
    );

    const refreshed = await get(
      'SELECT id, full_name as fullName, email, role, status, created_at as createdAt FROM users WHERE id = ?',
      [user.id]
    );

    res.json({ user: refreshed });
  }
);

module.exports = router;
