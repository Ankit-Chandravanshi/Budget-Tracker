const express = require('express');
const cors = require('cors');
const db = require('./database.js'); 

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// =================================================================
// ===== 1. PERSONAL FINANCE API ===================================
// =================================================================

// --- TRANSACTION CRUD & FILTERING ---
app.get('/api/transactions', (req, res) => {
    const { q, category } = req.query; 
    let sql = "SELECT * FROM transactions WHERE 1=1"; 
    const params = [];
    if (q) { 
        sql += " AND description LIKE ?"; 
        params.push(`%${q}%`); 
    } 
    if (category) { 
        sql += " AND category = ?"; 
        params.push(category); 
    }
    sql += " ORDER BY date DESC"; 
    db.all(sql, params, (err, rows) => { 
        if (err) return res.status(500).json({ error: err.message }); 
        res.json(rows); 
    });
});
app.post('/api/transactions', (req, res) => {
  const { description, amount, category, date } = req.body;
  const sql = `INSERT INTO transactions (description, amount, category, date) VALUES (?, ?, ?, ?)`;
  db.run(sql, [description, amount, category, date], function(err) { 
      if (err) return res.status(400).json({ error: err.message }); 
      res.status(201).json({ id: this.lastID, ...req.body }); 
    });
});
app.put('/api/transactions/:id', (req, res) => {
  const { description, amount, category, date } = req.body;
  const sql = `UPDATE transactions SET description = ?, amount = ?, category = ?, date = ? WHERE id = ?`;
  db.run(sql, [description, amount, category, date, req.params.id], function(err) { 
      if (err) return res.status(400).json({ error: err.message }); 
      if (this.changes === 0) return res.status(404).json({ message: 'Transaction not found' }); 
      res.json({ id: req.params.id, ...req.body }); 
    });
});
app.delete('/api/transactions/:id', (req, res) => {
  const sql = 'DELETE FROM transactions WHERE id = ?';
  db.run(sql, req.params.id, function(err) { 
      if (err) return res.status(400).json({ error: err.message }); 
      if (this.changes === 0) return res.status(404).json({ message: 'Transaction not found' }); 
      res.status(204).send(); 
    });
});

// --- REPORTS & SUMMARIES API (Bug Fixed) ---
const LATEST_EXPENSE_MONTH_SUBQUERY = `(SELECT strftime('%Y-%m', MAX(date)) FROM transactions WHERE amount < 0)`;
app.get('/api/reports/summary', (req, res) => {
    const sql = `SELECT SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END) as income, SUM(CASE WHEN amount < 0 THEN amount ELSE 0 END) as expense FROM transactions WHERE strftime('%Y-%m', date) = ${LATEST_EXPENSE_MONTH_SUBQUERY}`;
    db.get(sql, [], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        const income = row.income || 0; 
        const expense = row.expense || 0;
        res.json({ income: income, expense: Math.abs(expense), savings: income + expense });
    });
});
app.get('/api/reports/spending-by-category', (req, res) => {
    const sql = `SELECT category, SUM(amount) as total FROM transactions WHERE amount < 0 AND strftime('%Y-%m', date) = ${LATEST_EXPENSE_MONTH_SUBQUERY} GROUP BY category`;
    db.all(sql, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        const data = rows.map(row => ({ category: row.category, total: Math.abs(row.total) }));
        res.json(data);
    });
});

// --- BUDGETS API ---
app.get('/api/budgets', (req, res) => {
    db.all("SELECT * FROM budgets", [], (err, rows) => { 
        if (err) return res.status(500).json({ error: err.message }); 
        res.json(rows); 
    });
});
app.post('/api/budgets', (req, res) => {
    const { category, limit_amount } = req.body;
    const sql = `INSERT INTO budgets (category, limit_amount) VALUES (?, ?) ON CONFLICT(category) DO UPDATE SET limit_amount = excluded.limit_amount`;
    db.run(sql, [category, limit_amount], function(err) { 
        if (err) return res.status(400).json({ error: err.message }); 
        res.status(201).json({ category, limit_amount }); 
    });
});

// =================================================================
// ===== 2. GROUP EXPENSE MANAGEMENT API ===========================
// =================================================================
app.post('/api/groups', (req, res) => {
    const { name, members } = req.body; 
    const groupSql = `INSERT INTO groups (name) VALUES (?)`;
    db.run(groupSql, [name], function(err) {
        if (err) return res.status(400).json({ error: err.message }); 
        const groupId = this.lastID;
        const memberSql = `INSERT INTO group_members (group_id, name) VALUES (?, ?)`;
        const memberPromises = members.map(member => new Promise((resolve, reject) => { 
            db.run(memberSql, [groupId, member], (err) => err ? reject(err) : resolve()); 
        }));
        Promise.all(memberPromises)
            .then(() => res.status(201).json({ id: groupId, name, members }))
            .catch(err => res.status(400).json({ error: "Failed to add members: " + err.message }));
    });
});
app.get('/api/groups', (req, res) => {
    const sql = `SELECT g.id, g.name, GROUP_CONCAT(gm.name) as members FROM groups g LEFT JOIN group_members gm ON g.id = gm.group_id GROUP BY g.id, g.name`;
    db.all(sql, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        const groups = rows.map(row => ({ ...row, members: row.members ? row.members.split(',') : [] }));
        res.json(groups);
    });
});
app.post('/api/groups/:id/expenses', (req, res) => {
    const { description, amount, paid_by, date } = req.body;
    const sql = `INSERT INTO group_expenses (group_id, description, amount, paid_by, date) VALUES (?, ?, ?, ?, ?)`;
    db.run(sql, [req.params.id, description, amount, paid_by, date], function(err) { 
        if (err) return res.status(400).json({ error: err.message }); 
        res.status(201).json({ id: this.lastID, ...req.body }); 
    });
});
app.get('/api/groups/:id/details', async (req, res) => {
    try {
        const group = await new Promise((resolve, reject) => db.get("SELECT * FROM groups WHERE id = ?", [req.params.id], (err, row) => err ? reject(err) : resolve(row)));
        if (!group) return res.status(404).json({ message: "Group not found" });
        const members = await new Promise((resolve, reject) => db.all("SELECT name FROM group_members WHERE group_id = ?", [req.params.id], (err, rows) => err ? reject(err) : resolve(rows.map(r => r.name))));
        const expenses = await new Promise((resolve, reject) => db.all("SELECT * FROM group_expenses WHERE group_id = ? ORDER BY date DESC", [req.params.id], (err, rows) => err ? reject(err) : resolve(rows)));
        const balances = {}; 
        members.forEach(m => balances[m] = 0);
        if (members.length > 0) { 
            expenses.forEach(expense => { 
                balances[expense.paid_by] += expense.amount; 
                const share = expense.amount / members.length; 
                members.forEach(m => balances[m] -= share); 
            }); 
        }
        res.json({ ...group, members, expenses, balances });
    } catch (err) { 
        res.status(500).json({ error: "Failed to fetch group details: " + err.message }); 
    }
});

app.listen(PORT, () => { console.log(`Server is listening on http://localhost:${PORT}`); });