const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db/database');

const router = express.Router();

// POST /api/auth/manager-login
router.post('/manager-login', async (req, res) => {
  const { password } = req.body;
  if (!password) return res.status(400).json({ error: 'Password required' });

  const manager = db.prepare('SELECT password_hash FROM manager WHERE id = 1').get();
  if (!manager) return res.status(500).json({ error: 'Manager account not configured' });

  const valid = await bcrypt.compare(password, manager.password_hash);
  if (!valid) return res.status(401).json({ error: 'Invalid password' });

  req.session.role = 'manager';
  req.session.save(err => {
    if (err) return res.status(500).json({ error: 'Session error' });
    res.json({ success: true });
  });
});

// POST /api/auth/employee-login
router.post('/employee-login', async (req, res) => {
  const { employeeId, pin } = req.body;
  if (!employeeId || !pin) return res.status(400).json({ error: 'Employee ID and PIN required' });

  const employee = db.prepare('SELECT * FROM employees WHERE id = ? AND is_active = 1').get(employeeId);
  if (!employee) return res.status(401).json({ error: 'Invalid credentials' });

  const valid = await bcrypt.compare(String(pin), employee.pin_hash);
  if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

  req.session.role = 'employee';
  req.session.employeeId = employee.id;
  req.session.employeeName = employee.name;
  req.session.save(err => {
    if (err) return res.status(500).json({ error: 'Session error' });
    res.json({ success: true, employeeId: employee.id, name: employee.name });
  });
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) return res.status(500).json({ error: 'Logout failed' });
    res.clearCookie('connect.sid');
    res.json({ success: true });
  });
});

// GET /api/auth/session
router.get('/session', (req, res) => {
  if (!req.session || !req.session.role) {
    return res.status(401).json({ authenticated: false });
  }
  res.json({
    authenticated: true,
    role: req.session.role,
    employeeId: req.session.employeeId || null,
    employeeName: req.session.employeeName || null
  });
});

module.exports = router;
