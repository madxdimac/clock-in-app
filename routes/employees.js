const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db/database');
const { requireManager } = require('../middleware/auth');

const router = express.Router();
router.use(requireManager);

// GET /api/employees
router.get('/', (req, res) => {
  const employees = db.prepare('SELECT id, name, is_active, created_at FROM employees ORDER BY name').all();
  res.json(employees);
});

// POST /api/employees
router.post('/', async (req, res) => {
  const { id, name, pin } = req.body;
  if (!id || !name || !pin) return res.status(400).json({ error: 'id, name, and pin required' });
  if (String(pin).length < 4) return res.status(400).json({ error: 'PIN must be at least 4 digits' });

  const existing = db.prepare('SELECT id FROM employees WHERE id = ?').get(id);
  if (existing) return res.status(409).json({ error: 'Employee ID already exists' });

  const pin_hash = await bcrypt.hash(String(pin), 12);
  db.prepare('INSERT INTO employees (id, name, pin_hash) VALUES (?, ?, ?)').run(id, name, pin_hash);
  res.status(201).json({ id, name, is_active: 1 });
});

// PUT /api/employees/:id
router.put('/:id', (req, res) => {
  const { name, is_active } = req.body;
  const employee = db.prepare('SELECT id FROM employees WHERE id = ?').get(req.params.id);
  if (!employee) return res.status(404).json({ error: 'Employee not found' });

  const fields = [];
  const values = [];
  if (name !== undefined) { fields.push('name = ?'); values.push(name); }
  if (is_active !== undefined) { fields.push('is_active = ?'); values.push(is_active ? 1 : 0); }
  if (fields.length === 0) return res.status(400).json({ error: 'Nothing to update' });

  values.push(req.params.id);
  db.prepare(`UPDATE employees SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  res.json({ success: true });
});

// DELETE /api/employees/:id — soft delete
router.delete('/:id', (req, res) => {
  const employee = db.prepare('SELECT id FROM employees WHERE id = ?').get(req.params.id);
  if (!employee) return res.status(404).json({ error: 'Employee not found' });
  db.prepare('UPDATE employees SET is_active = 0 WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// PUT /api/employees/:id/pin
router.put('/:id/pin', async (req, res) => {
  const { newPin } = req.body;
  if (!newPin) return res.status(400).json({ error: 'newPin required' });
  if (String(newPin).length < 4) return res.status(400).json({ error: 'PIN must be at least 4 digits' });

  const employee = db.prepare('SELECT id FROM employees WHERE id = ?').get(req.params.id);
  if (!employee) return res.status(404).json({ error: 'Employee not found' });

  const pin_hash = await bcrypt.hash(String(newPin), 12);
  db.prepare('UPDATE employees SET pin_hash = ? WHERE id = ?').run(pin_hash, req.params.id);
  res.json({ success: true });
});

module.exports = router;
