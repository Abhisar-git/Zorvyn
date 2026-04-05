const express = require('express');
const { body, param, query } = require('express-validator');

const { all, get, run } = require('../db');
const { handleValidation } = require('../validators/common');
const { requireAuth, requireRole } = require('../middleware/auth');
const { nowIso } = require('../utils/time');

const router = express.Router();

router.post(
  '/',
  requireAuth,
  requireRole('admin'),
  [
    body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than zero.'),
    body('kind').isIn(['income', 'expense']).withMessage('Kind must be income or expense.'),
    body('category').isString().isLength({ min: 2 }).withMessage('Category is required.'),
    body('occurredOn').isISO8601().withMessage('Date must be ISO-8601.'),
    body('notes').optional().isString().isLength({ max: 500 }),
  ],
  handleValidation,
  async (req, res) => {
    const { amount, kind, category, occurredOn, notes } = req.body;
    const timestamp = nowIso();

    const result = await run(
      `INSERT INTO records (amount, kind, category, occurred_on, notes, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)` ,
      [amount, kind, category, occurredOn, notes || null, req.user.id, timestamp, timestamp]
    );

    const record = await get(
      `SELECT id, amount, kind, category, occurred_on as occurredOn, notes, created_by as createdBy,
              created_at as createdAt, updated_at as updatedAt
       FROM records WHERE id = ?`,
      [result.id]
    );

    res.status(201).json({ record });
  }
);

router.get(
  '/',
  requireAuth,
  requireRole('analyst'),
  [
    query('from').optional().isISO8601(),
    query('to').optional().isISO8601(),
    query('category').optional().isString(),
    query('kind').optional().isIn(['income', 'expense']),
    query('minAmount').optional().isFloat(),
    query('maxAmount').optional().isFloat(),
    query('limit').optional().isInt({ min: 1, max: 200 }),
    query('offset').optional().isInt({ min: 0 }),
    query('sort').optional().isIn(['date_desc', 'date_asc', 'amount_desc', 'amount_asc']),
  ],
  handleValidation,
  async (req, res) => {
    const filters = [];
    const params = [];

    if (req.query.from) {
      filters.push('occurred_on >= ?');
      params.push(req.query.from);
    }

    if (req.query.to) {
      filters.push('occurred_on <= ?');
      params.push(req.query.to);
    }

    if (req.query.category) {
      filters.push('category = ?');
      params.push(req.query.category);
    }

    if (req.query.kind) {
      filters.push('kind = ?');
      params.push(req.query.kind);
    }

    if (req.query.minAmount) {
      filters.push('amount >= ?');
      params.push(req.query.minAmount);
    }

    if (req.query.maxAmount) {
      filters.push('amount <= ?');
      params.push(req.query.maxAmount);
    }

    const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

    const sortMap = {
      date_desc: 'occurred_on DESC',
      date_asc: 'occurred_on ASC',
      amount_desc: 'amount DESC',
      amount_asc: 'amount ASC',
    };

    const orderBy = sortMap[req.query.sort] || 'occurred_on DESC';
    const limit = req.query.limit ? Number(req.query.limit) : 50;
    const offset = req.query.offset ? Number(req.query.offset) : 0;

    const records = await all(
      `SELECT id, amount, kind, category, occurred_on as occurredOn, notes, created_by as createdBy,
              created_at as createdAt, updated_at as updatedAt
       FROM records ${where} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    res.json({ records, paging: { limit, offset } });
  }
);

router.get(
  '/:id',
  requireAuth,
  requireRole('analyst'),
  [param('id').isInt().withMessage('Record id must be an integer.')],
  handleValidation,
  async (req, res) => {
    const record = await get(
      `SELECT id, amount, kind, category, occurred_on as occurredOn, notes, created_by as createdBy,
              created_at as createdAt, updated_at as updatedAt
       FROM records WHERE id = ?`,
      [req.params.id]
    );

    if (!record) {
      return res.status(404).json({ error: 'Record not found.' });
    }

    res.json({ record });
  }
);

router.patch(
  '/:id',
  requireAuth,
  requireRole('admin'),
  [
    param('id').isInt().withMessage('Record id must be an integer.'),
    body('amount').optional().isFloat({ gt: 0 }),
    body('kind').optional().isIn(['income', 'expense']),
    body('category').optional().isString().isLength({ min: 2 }),
    body('occurredOn').optional().isISO8601(),
    body('notes').optional().isString().isLength({ max: 500 }),
  ],
  handleValidation,
  async (req, res) => {
    const record = await get('SELECT * FROM records WHERE id = ?', [req.params.id]);
    if (!record) {
      return res.status(404).json({ error: 'Record not found.' });
    }

    const updates = {
      amount: req.body.amount ?? record.amount,
      kind: req.body.kind ?? record.kind,
      category: req.body.category ?? record.category,
      occurred_on: req.body.occurredOn ?? record.occurred_on,
      notes: req.body.notes ?? record.notes,
    };

    await run(
      `UPDATE records SET amount = ?, kind = ?, category = ?, occurred_on = ?, notes = ?, updated_at = ? WHERE id = ?`,
      [
        updates.amount,
        updates.kind,
        updates.category,
        updates.occurred_on,
        updates.notes,
        nowIso(),
        record.id,
      ]
    );

    const refreshed = await get(
      `SELECT id, amount, kind, category, occurred_on as occurredOn, notes, created_by as createdBy,
              created_at as createdAt, updated_at as updatedAt
       FROM records WHERE id = ?`,
      [record.id]
    );

    res.json({ record: refreshed });
  }
);

router.delete(
  '/:id',
  requireAuth,
  requireRole('admin'),
  [param('id').isInt().withMessage('Record id must be an integer.')],
  handleValidation,
  async (req, res) => {
    const record = await get('SELECT id FROM records WHERE id = ?', [req.params.id]);
    if (!record) {
      return res.status(404).json({ error: 'Record not found.' });
    }

    await run('DELETE FROM records WHERE id = ?', [req.params.id]);
    res.status(204).send();
  }
);

module.exports = router;
