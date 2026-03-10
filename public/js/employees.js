let editingId = null;
let pinTargetId = null;

async function init() {
  const session = await requireSession('manager');
  if (!session) return;
  document.getElementById('logout-btn').addEventListener('click', logout);
  document.getElementById('add-btn').addEventListener('click', openAddModal);
  document.getElementById('modal-cancel').addEventListener('click', closeModal);
  document.getElementById('modal-save').addEventListener('click', saveEmployee);
  document.getElementById('pin-cancel').addEventListener('click', closePinModal);
  document.getElementById('pin-save').addEventListener('click', savePin);
  await loadEmployees();
}

async function logout() {
  await apiFetch('/api/auth/logout', { method: 'POST' });
  window.location.href = '/index.html';
}

async function loadEmployees() {
  const tbody = document.getElementById('emp-body');
  try {
    const employees = await apiJSON('/api/employees');
    if (!employees) return;
    if (employees.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="empty-state">No employees yet.</td></tr>';
      return;
    }
    tbody.innerHTML = employees.map(e => `
      <tr>
        <td>${e.name}</td>
        <td><code>${e.id}</code></td>
        <td><span class="badge ${e.is_active ? 'badge-active' : 'badge-inactive'}">${e.is_active ? 'Active' : 'Inactive'}</span></td>
        <td>${new Date(e.created_at).toLocaleDateString()}</td>
        <td class="actions">
          <button class="btn btn-secondary btn-sm" onclick="openEditModal('${e.id}', '${e.name}')">Edit</button>
          <button class="btn btn-secondary btn-sm" onclick="openPinModal('${e.id}', '${e.name}')">Reset PIN</button>
          <button class="btn btn-secondary btn-sm" onclick="toggleActive('${e.id}', ${e.is_active})">${e.is_active ? 'Deactivate' : 'Reactivate'}</button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    showError('Failed to load employees: ' + err.message);
  }
}

function openAddModal() {
  editingId = null;
  document.getElementById('modal-title').textContent = 'Add Employee';
  document.getElementById('id-field').style.display = 'block';
  document.getElementById('pin-field').style.display = 'block';
  document.getElementById('modal-id').value = '';
  document.getElementById('modal-name').value = '';
  document.getElementById('modal-pin').value = '';
  document.getElementById('modal-error').style.display = 'none';
  document.getElementById('emp-modal').classList.add('open');
}

function openEditModal(id, name) {
  editingId = id;
  document.getElementById('modal-title').textContent = 'Edit Employee';
  document.getElementById('id-field').style.display = 'none';
  document.getElementById('pin-field').style.display = 'none';
  document.getElementById('modal-name').value = name;
  document.getElementById('modal-error').style.display = 'none';
  document.getElementById('emp-modal').classList.add('open');
}

function closeModal() {
  document.getElementById('emp-modal').classList.remove('open');
}

async function saveEmployee() {
  const saveBtn = document.getElementById('modal-save');
  const errEl = document.getElementById('modal-error');
  errEl.style.display = 'none';
  saveBtn.disabled = true;

  try {
    const name = document.getElementById('modal-name').value.trim();
    if (!name) { errEl.textContent = 'Name is required'; errEl.style.display = 'block'; return; }

    if (editingId) {
      await apiJSON(`/api/employees/${editingId}`, { method: 'PUT', body: { name } });
    } else {
      const id = document.getElementById('modal-id').value.trim();
      const pin = document.getElementById('modal-pin').value;
      if (!id) { errEl.textContent = 'Employee ID is required'; errEl.style.display = 'block'; return; }
      if (!pin || pin.length < 4) { errEl.textContent = 'PIN must be at least 4 digits'; errEl.style.display = 'block'; return; }
      await apiJSON('/api/employees', { method: 'POST', body: { id, name, pin } });
    }

    closeModal();
    await loadEmployees();
    showSuccessMsg('Employee saved.');
  } catch (err) {
    errEl.textContent = err.message;
    errEl.style.display = 'block';
  } finally {
    saveBtn.disabled = false;
  }
}

async function toggleActive(id, currentlyActive) {
  const action = currentlyActive ? 'deactivate' : 'reactivate';
  if (!confirm(`${action.charAt(0).toUpperCase() + action.slice(1)} this employee?`)) return;
  try {
    await apiJSON(`/api/employees/${id}`, { method: 'PUT', body: { is_active: currentlyActive ? 0 : 1 } });
    await loadEmployees();
  } catch (err) {
    showError('Update failed: ' + err.message);
  }
}

function openPinModal(id, name) {
  pinTargetId = id;
  document.getElementById('pin-modal-name').textContent = `Employee: ${name} (${id})`;
  document.getElementById('new-pin').value = '';
  document.getElementById('confirm-pin').value = '';
  document.getElementById('pin-modal-error').style.display = 'none';
  document.getElementById('pin-modal').classList.add('open');
}

function closePinModal() {
  document.getElementById('pin-modal').classList.remove('open');
}

async function savePin() {
  const saveBtn = document.getElementById('pin-save');
  const errEl = document.getElementById('pin-modal-error');
  errEl.style.display = 'none';
  saveBtn.disabled = true;

  try {
    const newPin = document.getElementById('new-pin').value;
    const confirmPin = document.getElementById('confirm-pin').value;
    if (!newPin || newPin.length < 4) { errEl.textContent = 'PIN must be at least 4 digits'; errEl.style.display = 'block'; return; }
    if (newPin !== confirmPin) { errEl.textContent = 'PINs do not match'; errEl.style.display = 'block'; return; }

    await apiJSON(`/api/employees/${pinTargetId}/pin`, { method: 'PUT', body: { newPin } });
    closePinModal();
    showSuccessMsg('PIN reset successfully.');
  } catch (err) {
    errEl.textContent = err.message;
    errEl.style.display = 'block';
  } finally {
    saveBtn.disabled = false;
  }
}

function showSuccessMsg(msg) {
  const el = document.getElementById('success-msg');
  el.textContent = msg;
  el.style.display = 'block';
  setTimeout(() => { el.style.display = 'none'; }, 3000);
}

init();
