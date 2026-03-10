let employees = [];
let editingId = null;

async function init() {
  const session = await requireSession('manager');
  if (!session) return;
  document.getElementById('logout-btn').addEventListener('click', logout);
  document.getElementById('add-btn').addEventListener('click', openAddModal);
  document.getElementById('filter-btn').addEventListener('click', loadSchedules);
  document.getElementById('clear-btn').addEventListener('click', clearFilters);
  document.getElementById('modal-cancel').addEventListener('click', closeModal);
  document.getElementById('modal-save').addEventListener('click', saveSchedule);

  // Default filter to today
  document.getElementById('filter-date').value = new Date().toISOString().slice(0, 10);

  employees = await apiJSON('/api/employees').catch(() => []);
  populateEmpSelects();
  await loadSchedules();
}

async function logout() {
  await apiFetch('/api/auth/logout', { method: 'POST' });
  window.location.href = '/index.html';
}

function populateEmpSelects() {
  const filterSel = document.getElementById('filter-emp');
  const modalSel = document.getElementById('modal-emp');
  employees.filter(e => e.is_active).forEach(e => {
    filterSel.innerHTML += `<option value="${e.id}">${e.name} (${e.id})</option>`;
    modalSel.innerHTML += `<option value="${e.id}">${e.name} (${e.id})</option>`;
  });
}

async function loadSchedules() {
  const tbody = document.getElementById('sched-body');
  const params = new URLSearchParams();
  const emp = document.getElementById('filter-emp').value;
  const date = document.getElementById('filter-date').value;
  if (emp) params.set('employeeId', emp);
  if (date) params.set('date', date);

  try {
    const rows = await apiJSON('/api/schedules?' + params.toString());
    if (!rows) return;
    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" class="empty-state">No schedules found.</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(r => {
      const hours = schedHours(r.start_time, r.end_time);
      return `<tr>
        <td>${r.name}</td>
        <td><code>${r.employee_id}</code></td>
        <td>${formatDate(r.scheduled_date)}</td>
        <td>${r.start_time}</td>
        <td>${r.end_time}</td>
        <td>${hours}</td>
        <td>${r.notes || '—'}</td>
        <td class="actions">
          <button class="btn btn-secondary btn-sm" onclick="openEditModal(${r.id})">Edit</button>
          <button class="btn btn-danger btn-sm" onclick="deleteSchedule(${r.id})">Delete</button>
        </td>
      </tr>`;
    }).join('');
  } catch (err) {
    showError('Failed to load schedules: ' + err.message);
  }
}

function schedHours(start, end) {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const mins = (eh * 60 + em) - (sh * 60 + sm);
  if (mins <= 0) return '—';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

function clearFilters() {
  document.getElementById('filter-emp').value = '';
  document.getElementById('filter-date').value = '';
  loadSchedules();
}

function openAddModal() {
  editingId = null;
  document.getElementById('modal-title').textContent = 'Add Schedule';
  document.getElementById('emp-field').style.display = 'block';
  document.getElementById('modal-emp').value = employees.find(e => e.is_active)?.id || '';
  document.getElementById('modal-date').value = new Date().toISOString().slice(0, 10);
  document.getElementById('modal-start').value = '09:00';
  document.getElementById('modal-end').value = '17:00';
  document.getElementById('modal-notes').value = '';
  document.getElementById('modal-error').style.display = 'none';
  document.getElementById('sched-modal').classList.add('open');
}

let schedCache = {};

async function openEditModal(id) {
  editingId = id;
  try {
    const rows = await apiJSON('/api/schedules');
    if (!rows) return;
    const r = rows.find(x => x.id === id);
    if (!r) return;
    document.getElementById('modal-title').textContent = 'Edit Schedule';
    document.getElementById('emp-field').style.display = 'none';
    document.getElementById('modal-date').value = r.scheduled_date;
    document.getElementById('modal-start').value = r.start_time;
    document.getElementById('modal-end').value = r.end_time;
    document.getElementById('modal-notes').value = r.notes || '';
    document.getElementById('modal-error').style.display = 'none';
    document.getElementById('sched-modal').classList.add('open');
  } catch (err) {
    showError('Failed to load schedule: ' + err.message);
  }
}

function closeModal() {
  document.getElementById('sched-modal').classList.remove('open');
}

async function saveSchedule() {
  const saveBtn = document.getElementById('modal-save');
  const errEl = document.getElementById('modal-error');
  errEl.style.display = 'none';
  saveBtn.disabled = true;

  try {
    const date = document.getElementById('modal-date').value;
    const startTime = document.getElementById('modal-start').value;
    const endTime = document.getElementById('modal-end').value;
    const notes = document.getElementById('modal-notes').value.trim() || null;

    if (!date || !startTime || !endTime) {
      errEl.textContent = 'Date, start time, and end time are required';
      errEl.style.display = 'block';
      return;
    }

    if (editingId) {
      await apiJSON(`/api/schedules/${editingId}`, {
        method: 'PUT',
        body: { date, startTime, endTime, notes }
      });
    } else {
      const employeeId = document.getElementById('modal-emp').value;
      await apiJSON('/api/schedules', {
        method: 'POST',
        body: { employeeId, date, startTime, endTime, notes }
      });
    }

    closeModal();
    await loadSchedules();
  } catch (err) {
    errEl.textContent = err.message;
    errEl.style.display = 'block';
  } finally {
    saveBtn.disabled = false;
  }
}

async function deleteSchedule(id) {
  if (!confirm('Delete this schedule?')) return;
  try {
    await apiJSON(`/api/schedules/${id}`, { method: 'DELETE' });
    await loadSchedules();
  } catch (err) {
    showError('Delete failed: ' + err.message);
  }
}

init();
