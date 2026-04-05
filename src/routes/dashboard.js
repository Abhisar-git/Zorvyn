const express = require('express');
const { query } = require('express-validator');

const { all, get } = require('../db');
const { handleValidation } = require('../validators/common');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get(
  '/summary',
  requireAuth,
  requireRole('viewer'),
  [
    query('from').optional().isISO8601(),
    query('to').optional().isISO8601(),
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

    const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

    const totals = await get(
      `SELECT
        COALESCE(SUM(CASE WHEN kind = 'income' THEN amount ELSE 0 END), 0) as totalIncome,
        COALESCE(SUM(CASE WHEN kind = 'expense' THEN amount ELSE 0 END), 0) as totalExpense
       FROM records ${where}`,
      params
    );

    const categoryTotals = await all(
      `SELECT category,
        COALESCE(SUM(CASE WHEN kind = 'income' THEN amount ELSE 0 END), 0) as incomeTotal,
        COALESCE(SUM(CASE WHEN kind = 'expense' THEN amount ELSE 0 END), 0) as expenseTotal
       FROM records ${where}
       GROUP BY category
       ORDER BY category ASC`,
      params
    );

    const recent = await all(
      `SELECT id, amount, kind, category, occurred_on as occurredOn, notes
       FROM records ${where}
       ORDER BY occurred_on DESC
       LIMIT 5`,
      params
    );

    const trend = await all(
      `SELECT strftime('%Y-%m', occurred_on) as month,
        COALESCE(SUM(CASE WHEN kind = 'income' THEN amount ELSE 0 END), 0) as incomeTotal,
        COALESCE(SUM(CASE WHEN kind = 'expense' THEN amount ELSE 0 END), 0) as expenseTotal
       FROM records ${where}
       GROUP BY month
       ORDER BY month DESC
       LIMIT 6`,
      params
    );

    const totalIncome = Number(totals?.totalIncome || 0);
    const totalExpense = Number(totals?.totalExpense || 0);

    res.json({
      summary: {
        totalIncome,
        totalExpense,
        netBalance: totalIncome - totalExpense,
      },
      categoryTotals,
      recentActivity: recent,
      monthlyTrend: trend,
    });
  }
);

module.exports = router;
