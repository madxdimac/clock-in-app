// Shared fetch wrapper — redirects to index on 401
async function apiFetch(url, options = {}) {
  const defaults = {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin'
  };
  const opts = { ...defaults, ...options };
  if (opts.body && typeof opts.body === 'object') {
    opts.body = JSON.stringify(opts.body);
  }

  const res = await fetch(url, opts);

  if (res.status === 401) {
    window.location.href = '/index.html';
    return null;
  }

  return res;
}

async function apiJSON(url, options = {}) {
  const res = await apiFetch(url, options);
  if (!res) return null;
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return res.json();
}

// Check session and redirect if wrong role
async function requireSession(expectedRole) {
  try {
    const res = await fetch('/api/auth/session', { credentials: 'same-origin' });
    const data = await res.json();
    if (!data.authenticated || data.role !== expectedRole) {
      window.location.href = '/index.html';
      return null;
    }
    return data;
  } catch {
    window.location.href = '/index.html';
    return null;
  }
}

function formatDateTime(isoStr) {
  if (!isoStr) return '—';
  return new Date(isoStr).toLocaleString();
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-');
  return new Date(y, m - 1, d).toLocaleDateString();
}

function calcHours(clockIn, clockOut) {
  if (!clockIn || !clockOut) return '—';
  const ms = new Date(clockOut) - new Date(clockIn);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return `${h}h ${m}m`;
}

function calcHoursDecimal(clockIn, clockOut) {
  if (!clockIn || !clockOut) return null;
  return (new Date(clockOut) - new Date(clockIn)) / 3600000;
}

function showError(msg, containerId = 'error-msg') {
  const el = document.getElementById(containerId);
  if (el) { el.textContent = msg; el.style.display = 'block'; }
}

function hideError(containerId = 'error-msg') {
  const el = document.getElementById(containerId);
  if (el) el.style.display = 'none';
}
