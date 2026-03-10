let employees = [];
let editingId = null;

async function init() {
  const session = await requireSession('manager');
  if (!session) return;
  document.getElementById('logout-btn').addEventListener('click', logout);
  document.getElementById('add-btn').addEventListener('click', openAddModal);
  document.getElementById('filter-btn').addEventListener('click', loadShifts);
  document.getElementById('clear-btn').addEventListener('click', clearFilters);
  document.getElementById('modal-cancel').addEventListener('click', closeModal);
  document.getElementById('modal-save').addEventListener('click', saveShift);

  employees = await apiJSON('/api/employees').catch(() => []);
  populateEmpFilter();
  await loadShifts();
}

async function logout() {
  await apiFetch('/api/auth/logout', { method: 'POST' });
  window.location.href = '/index.html';
}

function populateEmpFilter() {
  const sel = document.getElementById('filter-emp');
  const modalSel = document.getElementById('modal-emp');
  employees.forEach(e => {
    sel.innerHTML += `<option value="${e.id}">${e.name} (${e.id})</option>`;
    modalSel.innerHTML += `<option value="${e.id}">${e.name} (${e.id})</option>`;
  });
}

async function loadShifts() {
  const tbody = document.getElementById('shifts-body');
  const params = new URLSearchParams();
  const emp = document.getElementById('filter-emp').value;
  const from = document.getElementById('filter-from').value;
  const to = document.getElementById('filter-to').value;
  if (emp) params.set('employeeId', emp);
  if (from) params.set('from', from);
  if (to) params.set('to', to);

  try {
    const shifts = await apiJSON('/api/shifts?' + params.toString());
    if (!shifts) return;
    if (shifts.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-state">No shifts found.</td></tr>';
      return;
    }
    tbody.innerHTML = shifts.map(s => `
      <tr>
        <td>${s.name}</td>
        <td><code>${s.employee_id}</code></td>
        <td>${formatDateTime(s.clock_in_time)}</td>
        <td>${s.clock_out_time ? formatDateTime(s.clock_out_time) : '<span class="badge badge-active">Active</span>'}</td>
        <td>${calcHours(s.clock_in_time, s.clock_out_time)}</td>
        <td>${s.notes || '—'}</td>
        <td class="actions">
          <button class="btn btn-secondary btn-sm" onclick="openEditModal(${s.id})">Edit</button>
          <button class="btn btn-danger btn-sm" onclick="deleteShift(${s.id})">Delete</button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    showError('Failed to load shifts: ' + err.message);
  }
}

function clearFilters() {
  document.getElementById('filter-emp').value = '';
  document.getElementById('filter-from').value = '';
  document.getElementById('filter-to').value = '';
  loadShifts();
}

function toLocalDatetimeInput(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  const pad = n => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalDatetimeInput(val) {
  if (!val) return null;
  return new Date(val).toISOString();
}

function openAddModal() {
  editingId = null;
  document.getElementById('modal-title').textContent = 'Add Shift';
  document.getElementById('emp-field').style.display = 'block';
  document.getElementById('modal-emp').value = employees[0]?.id || '';
  document.getElementById('modal-clock-in').value = '';
  document.getElementById('modal-clock-out').value = '';
  document.getElementById('modal-notes').value = '';
  document.getElementById('modal-error').style.display = 'none';
  document.getElementById('shift-modal').classList.add('open');
}

let shiftCache = {};

async function openEditModal(id) {
  editingId = id;
  // fetch fresh shift data
  try {
    const shifts = await apiJSON('/api/shifts');
    if (!shifts) return;
    const s = shifts.find(x => x.id === id);
    if (!s) return;

    document.getElementById('modal-title').textContent = 'Edit Shift';
    document.getElementById('emp-field').style.display = 'none';
    document.getElementById('modal-clock-in').value = toLocalDatetimeInput(s.clock_in_time);
    document.getElementById('modal-clock-out').value = toLocalDatetimeInput(s.clock_out_time);
    document.getElementById('modal-notes').value = s.notes || '';
    document.getElementById('modal-error').style.display = 'none';
    document.getElementById('shift-modal').classList.add('open');
    shiftCache[id] = s;
  } catch (err) {
    showError('Failed to load shift: ' + err.message);
  }
}

function closeModal() {
  document.getElementById('shift-modal').classList.remove('open');
}

async function saveShift() {
  const saveBtn = document.getElementById('modal-save');
  const errEl = document.getElementById('modal-error');
  errEl.style.display = 'none';
  saveBtn.disabled = true;

  try {
    const clockIn = fromLocalDatetimeInput(document.getElementById('modal-clock-in').value);
    const clockOut = fromLocalDatetimeInput(document.getElementById('modal-clock-out').value);
    const notes = document.getElementById('modal-notes').value.trim() || null;

    if (!clockIn) {
      errEl.textContent = 'Clock-in time is required';
      errEl.style.display = 'block';
      return;
    }

    if (editingId) {
      await apiJSON(`/api/shifts/${editingId}`, {
        method: 'PUT',
        body: { clock_in_time: clockIn, clock_out_time: clockOut, notes }
      });
    } else {
      const empId = document.getElementById('modal-emp').value;
      await apiJSON('/api/shifts', {
        method: 'POST',
        body: { employee_id: empId, clock_in_time: clockIn, clock_out_time: clockOut, notes }
      });
    }

    closeModal();
    await loadShifts();
  } catch (err) {
    errEl.textContent = err.message;
    errEl.style.display = 'block';
  } finally {
    saveBtn.disabled = false;
  }
}

async function deleteShift(id) {
  if (!confirm('Delete this shift? This cannot be undone.')) return;
  try {
    await apiJSON(`/api/shifts/${id}`, { method: 'DELETE' });
    await loadShifts();
  } catch (err) {
    showError('Delete failed: ' + err.message);
  }
}

init();
