function requireManager(req, res, next) {
  if (req.session && req.session.role === 'manager') return next();
  res.status(401).json({ error: 'Manager authentication required' });
}

function requireEmployee(req, res, next) {
  if (req.session && req.session.role === 'employee') return next();
  res.status(401).json({ error: 'Employee authentication required' });
}

function requireAuth(req, res, next) {
  if (req.session && (req.session.role === 'manager' || req.session.role === 'employee')) return next();
  res.status(401).json({ error: 'Authentication required' });
}

module.exports = { requireManager, requireEmployee, requireAuth };
