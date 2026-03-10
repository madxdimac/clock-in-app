let session = null;
let clockedInTime = null;
let elapsedTimer = null;
let openShiftId = null;

async function init() {
  session = await requireSession('employee');
  if (!session) return;
  document.getElementById('emp-name').textContent = session.employeeName || session.employeeId;
  document.getElementById('logout-btn').addEventListener('click', logout);
  await Promise.all([loadStatus(), loadHistory(), loadTodaySchedule()]);
}

async function logout() {
  await apiFetch('/api/auth/logout', { method: 'POST' });
  window.location.href = '/index.html';
}

async function loadStatus() {
  const shifts = await apiJSON('/api/shifts/my').catch(() => null);
  if (!shifts) return;
  const open = shifts.find(s => !s.clock_out_time);
  if (open) {
    setClocked(true, open.clock_in_time, open.id);
  } else {
    setClocked(false);
  }
}

function setClocked(isIn, clockInTime, shiftId) {
  const statusEl = document.getElementById('clock-status');
  const elapsedEl = document.getElementById('elapsed');
  const sinceEl = document.getElementById('clock-since');
  const btn = document.getElementById('clock-btn');

  clearInterval(elapsedTimer);

  if (isIn) {
    clockedInTime = new Date(clockInTime);
    openShiftId = shiftId;
    statusEl.textContent = 'Currently Clocked In';
    elapsedEl.style.display = 'block';
    sinceEl.textContent = `Since ${formatDateTime(clockInTime)}`;
    btn.textContent = 'Clock Out';
    btn.className = 'btn btn-danger';
    btn.style.display = 'inline-flex';
    btn.onclick = doCockOut;
    tickElapsed();
    elapsedTimer = setInterval(tickElapsed, 1000);
  } else {
    clockedInTime = null;
    openShiftId = null;
    statusEl.textContent = 'Not Clocked In';
    elapsedEl.style.display = 'none';
    sinceEl.textContent = '';
    btn.textContent = 'Clock In';
    btn.className = 'btn btn-primary';
    btn.style.display = 'inline-flex';
    btn.onclick = doClockIn;
    btn.style.fontSize = '1rem';
    btn.style.padding = '12px 36px';
  }
}

function tickElapsed() {
  if (!clockedInTime) return;
  const ms = Date.now() - clockedInTime.getTime();
  const h = Math.floor(ms / 3600000).toString().padStart(2, '0');
  const m = Math.floor((ms % 3600000) / 60000).toString().padStart(2, '0');
  const s = Math.floor((ms % 60000) / 1000).toString().padStart(2, '0');
  document.getElementById('elapsed').textContent = `${h}:${m}:${s}`;
}

async function doClockIn() {
  const btn = document.getElementById('clock-btn');
  btn.disabled = true;
  hideError();
  try {
    const data = await apiJSON('/api/shifts/clock-in', { method: 'POST' });
    if (!data) return;
    setClocked(true, data.clock_in_time, data.id);
    await loadHistory();
  } catch (err) {
    showError(err.message);
  } finally {
    btn.disabled = false;
  }
}

async function doCockOut() {
  const btn = document.getElementById('clock-btn');
  btn.disabled = true;
  hideError();
  try {
    await apiJSON('/api/shifts/clock-out', { method: 'POST' });
    setClocked(false);
    await loadHistory();
  } catch (err) {
    showError(err.message);
  } finally {
    btn.disabled = false;
  }
}

async function loadHistory() {
  const tbody = document.getElementById('history-body');
  const shifts = await apiJSON('/api/shifts/my').catch(() => null);
  if (!shifts) return;
  if (shifts.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-state">No shifts yet.</td></tr>';
    return;
  }
  tbody.innerHTML = shifts.map(s => `
    <tr>
      <td>${new Date(s.clock_in_time).toLocaleDateString()}</td>
      <td>${formatDateTime(s.clock_in_time)}</td>
      <td>${s.clock_out_time ? formatDateTime(s.clock_out_time) : '<span class="badge badge-active">Active</span>'}</td>
      <td>${calcHours(s.clock_in_time, s.clock_out_time)}</td>
      <td>${s.notes || '—'}</td>
    </tr>
  `).join('');
}

async function loadTodaySchedule() {
  const today = new Date().toISOString().slice(0, 10);
  const schedEl = document.getElementById('today-schedule');
  try {
    // Employees can't hit /api/schedules, we'll need the manager endpoint
    // Instead show nothing silently — schedule info shown on manager side
    // We can add a dedicated employee schedule endpoint if needed
    schedEl.innerHTML = '';
  } catch {
    schedEl.innerHTML = '';
  }
}

init();
