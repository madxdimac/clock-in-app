const express = require('express');
const db = require('../db/database');
const { requireManager, requireEmployee } = require('../middleware/auth');

const router = express.Router();

// POST /api/shifts/clock-in (Employee)
router.post('/clock-in', requireEmployee, (req, res) => {
  const employeeId = req.session.employeeId;
  const open = db.prepare('SELECT id FROM shifts WHERE employee_id = ? AND clock_out_time IS NULL').get(employeeId);
  if (open) return res.status(409).json({ error: 'Already clocked in' });

  const now = new Date().toISOString();
  const result = db.prepare('INSERT INTO shifts (employee_id, clock_in_time) VALUES (?, ?)').run(employeeId, now);
  res.status(201).json({ id: result.lastInsertRowid, clock_in_time: now });
});

// POST /api/shifts/clock-out (Employee)
router.post('/clock-out', requireEmployee, (req, res) => {
  const employeeId = req.session.employeeId;
  const open = db.prepare('SELECT id FROM shifts WHERE employee_id = ? AND clock_out_time IS NULL').get(employeeId);
  if (!open) return res.status(409).json({ error: 'Not currently clocked in' });

  const now = new Date().toISOString();
  db.prepare(`UPDATE shifts SET clock_out_time = ?, updated_at = ? WHERE id = ?`).run(now, now, open.id);
  res.json({ id: open.id, clock_out_time: now });
});

// GET /api/shifts/active (Manager) — all clocked-in employees with status
router.get('/active', requireManager, (req, res) => {
  const now = new Date();
  const todayDate = now.toISOString().slice(0, 10);

  // Get all currently open shifts with employee info
  const activeShifts = db.prepare(`
    SELECT s.id, s.employee_id, e.name, s.clock_in_time
    FROM shifts s
    JOIN employees e ON e.id = s.employee_id
    WHERE s.clock_out_time IS NULL
    ORDER BY s.clock_in_time
  `).all();

  // Get today's schedules
  const schedules = db.prepare(`
    SELECT employee_id, start_time, end_time
    FROM schedules
    WHERE scheduled_date = ?
  `).all(todayDate);
  const scheduleMap = {};
  for (const s of schedules) scheduleMap[s.employee_id] = s;

  const result = activeShifts.map(shift => {
    const clockIn = new Date(shift.clock_in_time);
    const elapsedMs = now - clockIn;
    const elapsedHours = elapsedMs / 3600000;

    const sched = scheduleMap[shift.employee_id];
    let status = 'ok';
    let scheduledHours = null;

    if (sched) {
      const [sh, sm] = sched.start_time.split(':').map(Number);
      const [eh, em] = sched.end_time.split(':').map(Number);
      scheduledHours = (eh * 60 + em - (sh * 60 + sm)) / 60;
      if (elapsedHours > scheduledHours) status = 'overtime';
    } else if (elapsedHours > 8) {
      status = 'overtime';
    }

    return {
      id: shift.id,
      employee_id: shift.employee_id,
      name: shift.name,
      clock_in_time: shift.clock_in_time,
      elapsed_hours: Math.round(elapsedHours * 100) / 100,
      status,
      scheduled_start: sched ? sched.start_time : null,
      scheduled_end: sched ? sched.end_time : null,
      scheduled_hours: scheduledHours
    };
  });

  // Add late employees (scheduled today but not clocked in)
  const activeIds = new Set(activeShifts.map(s => s.employee_id));
  const lateEntries = [];

  for (const sched of schedules) {
    if (activeIds.has(sched.employee_id)) continue;
    const [sh, sm] = sched.start_time.split(':').map(Number);
    const schedStart = new Date(now);
    schedStart.setHours(sh, sm, 0, 0);
    const bufferMs = 5 * 60 * 1000; // 5 min buffer
    if (now > new Date(schedStart.getTime() + bufferMs)) {
      const emp = db.prepare('SELECT id, name FROM employees WHERE id = ? AND is_active = 1').get(sched.employee_id);
      if (emp) {
        lateEntries.push({
          id: null,
          employee_id: emp.id,
          name: emp.name,
          clock_in_time: null,
          elapsed_hours: 0,
          status: 'late',
          scheduled_start: sched.start_time,
          scheduled_end: sched.end_time
        });
      }
    }
  }

  res.json([...result, ...lateEntries]);
});

// GET /api/shifts/my (Employee)
router.get('/my', requireEmployee, (req, res) => {
  const shifts = db.prepare(`
    SELECT id, clock_in_time, clock_out_time, notes, created_at
    FROM shifts
    WHERE employee_id = ?
    ORDER BY clock_in_time DESC
    LIMIT 50
  `).all(req.session.employeeId);
  res.json(shifts);
});

// GET /api/shifts (Manager) — full log with filters
router.get('/', requireManager, (req, res) => {
  const { employeeId, from, to } = req.query;
  let query = `
    SELECT s.id, s.employee_id, e.name, s.clock_in_time, s.clock_out_time, s.notes, s.updated_at
    FROM shifts s
    JOIN employees e ON e.id = s.employee_id
    WHERE 1=1
  `;
  const params = [];
  if (employeeId) { query += ' AND s.employee_id = ?'; params.push(employeeId); }
  if (from) { query += ' AND s.clock_in_time >= ?'; params.push(from); }
  if (to) { query += ' AND s.clock_in_time <= ?'; params.push(to + 'T23:59:59.999Z'); }
  query += ' ORDER BY s.clock_in_time DESC';

  const shifts = db.prepare(query).all(...params);
  res.json(shifts);
});

// POST /api/shifts (Manager) — manually add shift
router.post('/', requireManager, (req, res) => {
  const { employee_id, clock_in_time, clock_out_time, notes } = req.body;
  if (!employee_id || !clock_in_time) return res.status(400).json({ error: 'employee_id and clock_in_time required' });

  const emp = db.prepare('SELECT id FROM employees WHERE id = ?').get(employee_id);
  if (!emp) return res.status(404).json({ error: 'Employee not found' });

  const now = new Date().toISOString();
  const result = db.prepare(`
    INSERT INTO shifts (employee_id, clock_in_time, clock_out_time, notes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(employee_id, clock_in_time, clock_out_time || null, notes || null, now, now);

  res.status(201).json({ id: result.lastInsertRowid });
});

// PUT /api/shifts/:id (Manager)
router.put('/:id', requireManager, (req, res) => {
  const { clock_in_time, clock_out_time, notes } = req.body;
  const shift = db.prepare('SELECT id FROM shifts WHERE id = ?').get(req.params.id);
  if (!shift) return res.status(404).json({ error: 'Shift not found' });

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE shifts SET clock_in_time = ?, clock_out_time = ?, notes = ?, updated_at = ?
    WHERE id = ?
  `).run(clock_in_time, clock_out_time || null, notes || null, now, req.params.id);

  res.json({ success: true });
});

// DELETE /api/shifts/:id (Manager)
router.delete('/:id', requireManager, (req, res) => {
  const shift = db.prepare('SELECT id FROM shifts WHERE id = ?').get(req.params.id);
  if (!shift) return res.status(404).json({ error: 'Shift not found' });
  db.prepare('DELETE FROM shifts WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
