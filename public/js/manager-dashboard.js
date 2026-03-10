let pollTimer = null;

async function init() {
  const session = await requireSession('manager');
  if (!session) return;
  document.getElementById('logout-btn').addEventListener('click', logout);
  await Promise.all([loadActive(), loadTodaySchedule()]);
  pollTimer = setInterval(loadActive, 60000);
}

async function logout() {
  await apiFetch('/api/auth/logout', { method: 'POST' });
  window.location.href = '/index.html';
}

async function loadActive() {
  const tbody = document.getElementById('active-body');
  const countEl = document.getElementById('active-count');
  const lastEl = document.getElementById('last-updated');
  try {
    const rows = await apiJSON('/api/shifts/active');
    if (!rows) return;

    const activeCount = rows.filter(r => r.clock_in_time).length;
    const lateCount = rows.filter(r => r.status === 'late').length;
    countEl.textContent = `(${activeCount} clocked in${lateCount ? `, ${lateCount} late` : ''})`;
    lastEl.textContent = `Updated ${new Date().toLocaleTimeString()}`;

    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No active shifts or scheduled employees.</td></tr>';
      return;
    }

    tbody.innerHTML = rows.map(r => {
      const rowClass = r.status === 'overtime' ? 'row-overtime' : r.status === 'late' ? 'row-late' : '';
      const elapsed = r.clock_in_time ? elapsedStr(r.elapsed_hours) : '—';
      const scheduled = r.scheduled_start
        ? `${r.scheduled_start} – ${r.scheduled_end}`
        : '—';
      const badge = r.status === 'overtime'
        ? '<span class="badge badge-overtime">Overtime</span>'
        : r.status === 'late'
        ? '<span class="badge badge-late">Late</span>'
        : '<span class="badge badge-ok">On Time</span>';

      return `<tr class="${rowClass}">
        <td>${r.name}</td>
        <td><code>${r.employee_id}</code></td>
        <td>${r.clock_in_time ? formatDateTime(r.clock_in_time) : '—'}</td>
        <td>${elapsed}</td>
        <td>${scheduled}</td>
        <td>${badge}</td>
      </tr>`;
    }).join('');
  } catch (err) {
    showError('Failed to load active shifts: ' + err.message);
  }
}

function elapsedStr(hours) {
  if (hours == null) return '—';
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return `${h}h ${m.toString().padStart(2,'0')}m`;
}

async function loadTodaySchedule() {
  const tbody = document.getElementById('schedule-body');
  const today = new Date().toISOString().slice(0, 10);
  try {
    const rows = await apiJSON(`/api/schedules?date=${today}`);
    if (!rows) return;
    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="empty-state">No schedules for today.</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td>${r.name}</td>
        <td><code>${r.employee_id}</code></td>
        <td>${r.start_time}</td>
        <td>${r.end_time}</td>
        <td>${r.notes || '—'}</td>
      </tr>
    `).join('');
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-state">Could not load schedules.</td></tr>';
  }
}

init();
