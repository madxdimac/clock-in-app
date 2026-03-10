const express = require('express');
const db = require('../db/database');
const { requireManager } = require('../middleware/auth');

const router = express.Router();
router.use(requireManager);

// GET /api/schedules
router.get('/', (req, res) => {
  const { employeeId, date } = req.query;
  let query = `
    SELECT s.id, s.employee_id, e.name, s.scheduled_date, s.start_time, s.end_time, s.notes
    FROM schedules s
    JOIN employees e ON e.id = s.employee_id
    WHERE 1=1
  `;
  const params = [];
  if (employeeId) { query += ' AND s.employee_id = ?'; params.push(employeeId); }
  if (date) { query += ' AND s.scheduled_date = ?'; params.push(date); }
  query += ' ORDER BY s.scheduled_date DESC, s.start_time';

  const schedules = db.prepare(query).all(...params);
  res.json(schedules);
});

// POST /api/schedules
router.post('/', (req, res) => {
  const { employeeId, date, startTime, endTime, notes } = req.body;
  if (!employeeId || !date || !startTime || !endTime) {
    return res.status(400).json({ error: 'employeeId, date, startTime, and endTime required' });
  }

  const emp = db.prepare('SELECT id FROM employees WHERE id = ?').get(employeeId);
  if (!emp) return res.status(404).json({ error: 'Employee not found' });

  const result = db.prepare(`
    INSERT INTO schedules (employee_id, scheduled_date, start_time, end_time, notes)
    VALUES (?, ?, ?, ?, ?)
  `).run(employeeId, date, startTime, endTime, notes || null);

  res.status(201).json({ id: result.lastInsertRowid });
});

// PUT /api/schedules/:id
router.put('/:id', (req, res) => {
  const { date, startTime, endTime, notes } = req.body;
  const sched = db.prepare('SELECT id FROM schedules WHERE id = ?').get(req.params.id);
  if (!sched) return res.status(404).json({ error: 'Schedule not found' });

  db.prepare(`
    UPDATE schedules SET scheduled_date = ?, start_time = ?, end_time = ?, notes = ?
    WHERE id = ?
  `).run(date, startTime, endTime, notes || null, req.params.id);

  res.json({ success: true });
});

// DELETE /api/schedules/:id
router.delete('/:id', (req, res) => {
  const sched = db.prepare('SELECT id FROM schedules WHERE id = ?').get(req.params.id);
  if (!sched) return res.status(404).json({ error: 'Schedule not found' });
  db.prepare('DELETE FROM schedules WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
