/* ============ Hệ thống Quản lý Du học — Frontend SPA ============ */
const $ = (s, el = document) => el.querySelector(s);
const app = $('#app');
let TOKEN = localStorage.getItem('token');
let USER = JSON.parse(localStorage.getItem('user') || 'null');
let TAB = 0;
let sideOpen = false;

const ROLE_META = {
  admin:  { name: 'Quản lý chung', color: 'var(--violet)' },
  sale:   { name: 'Sale / Tư vấn', color: 'var(--accent)' },
  ketoan: { name: 'Kế toán',       color: 'var(--accent2)' },
  gv:     { name: 'Giáo viên',     color: 'var(--blue)' },
  hoso:   { name: 'Hồ sơ',         color: 'var(--amber)' },
};
const MENUS = {
  admin:  [['📊','Dashboard'],['⚖️','Duyệt đặc cách'],['👥','Học sinh'],['🧑‍💼','Nhân sự']],
  sale:   [['🤝','Học sinh của tôi'],['➕','Thêm hồ sơ'],['💵','Hoa hồng']],
  ketoan: [['💰','Sổ quỹ & Invoice'],['📈','Dự thu/chi'],['🧾','Lương & HH']],
  gv:     [['✅','Điểm danh'],['📝','Chấm điểm & đánh giá']],
  hoso:   [['📁','Danh sách hồ sơ'],['🧭','Tiến độ & Check-list'],['💹','Thẩm định tài chính']],
};

/* ---------- API helper ---------- */
async function api(path, opts = {}) {
  const res = await fetch('/api' + path, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(TOKEN ? { Authorization: 'Bearer ' + TOKEN } : {}),
      ...(opts.headers || {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (res.status === 401) { logout(); throw new Error('Hết phiên'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Lỗi máy chủ');
  return data;
}

// Upload file (multipart) — không set Content-Type để browser tự thêm boundary
async function apiUpload(path, formData) {
  const res = await fetch('/api' + path, {
    method: 'POST',
    headers: { ...(TOKEN ? { Authorization: 'Bearer ' + TOKEN } : {}) },
    body: formData,
  });
  if (res.status === 401) { logout(); throw new Error('Hết phiên'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Lỗi tải lên');
  return data;
}

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = '✓ ' + msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (n) => (Number(n) || 0).toLocaleString('vi-VN') + ' ₫';
const initials = (n) => (n || '?').trim().split(' ').pop()[0];

/* ---------- LOGIN ---------- */
function renderLogin(error) {
  app.innerHTML = `
  <div class="login-wrap"><div class="login">
    <div class="logo">한</div>
    <h1>Đăng nhập hệ thống</h1>
    <p>Quản lý du học Hàn Quốc</p>
    ${error ? `<div class="err">${esc(error)}</div>` : ''}
    <div class="field"><label>Tên đăng nhập</label><input id="u" autocomplete="username" value=""></div>
    <div class="field"><label>Mật khẩu</label><input id="p" type="password" autocomplete="current-password"></div>
    <button class="btn" style="width:100%" id="loginBtn">Đăng nhập</button>
    <div class="demo-accts">
      <b>Tài khoản demo</b> (mật khẩu: <b>123456</b>)<br>
      admin · sale · ketoan · gv · hoso
    </div>
  </div></div>`;
  const submit = async () => {
    try {
      const data = await api('/login', { method: 'POST', body: { username: $('#u').value.trim(), password: $('#p').value } });
      TOKEN = data.token; USER = data.user;
      localStorage.setItem('token', TOKEN); localStorage.setItem('user', JSON.stringify(USER));
      TAB = 0; renderApp();
    } catch (e) { renderLogin(e.message); }
  };
  $('#loginBtn').onclick = submit;
  $('#p').onkeydown = (e) => { if (e.key === 'Enter') submit(); };
}

function logout() {
  localStorage.clear(); TOKEN = null; USER = null; renderLogin();
}

/* ---------- APP SHELL ---------- */
function renderApp() {
  const m = ROLE_META[USER.role];
  const menu = MENUS[USER.role];
  app.innerHTML = `
  <div class="app-layout">
    <aside class="side ${sideOpen ? 'open' : ''}" id="side">
      <div class="brand"><div class="logo">한</div><div><b>HÀN QUỐC EDU</b><span>Hệ thống quản lý du học</span></div></div>
      <div class="nav" id="nav">
        ${menu.map((it, i) => `<button class="${i === TAB ? 'active' : ''}" data-i="${i}"><span class="ic">${it[0]}</span>${it[1]}</button>`).join('')}
      </div>
      <div class="side-foot"><button class="logout" id="logout">↩ Đăng xuất</button></div>
    </aside>
    <main class="main">
      <div class="top">
        <div style="display:flex;gap:12px;align-items:center">
          <button class="menu-btn" id="menuBtn">☰</button>
          <div><h1 id="pageTitle"></h1><p>Mọi thay đổi trạng thái đều tự gửi thông báo đến phòng ban liên quan</p></div>
        </div>
        <div style="display:flex;align-items:center;gap:12px">
          <button id="bell" style="position:relative;background:var(--panel);border:1px solid var(--line);color:var(--ink);width:40px;height:40px;border-radius:11px;font-size:17px">🔔<span id="bellDot" style="display:none;position:absolute;top:-5px;right:-5px;background:var(--accent);color:#fff;font-size:10px;font-weight:700;min-width:18px;height:18px;border-radius:9px;padding:0 4px;line-height:18px"></span></button>
          <div class="who"><div><b style="font-size:13px">${esc(USER.name)}</b><small>${m.name}</small></div>
            <div class="av" style="background:${m.color}">${esc(initials(USER.name))}</div></div>
        </div>
      </div>
      <div id="view"></div>
    </main>
  </div>`;
  $('#nav').onclick = (e) => { const b = e.target.closest('button'); if (b) { TAB = +b.dataset.i; sideOpen = false; renderApp(); } };
  $('#logout').onclick = logout;
  $('#menuBtn').onclick = () => { sideOpen = !sideOpen; $('#side').classList.toggle('open', sideOpen); };
  $('#bell').onclick = openNotifications;
  $('#pageTitle').textContent = menu[TAB][1];
  loadBell();
  renderView();
}

/* ---------- NOTIFICATIONS ---------- */
async function loadBell() {
  try {
    const list = await api('/notifications');
    const unread = list.filter(n => !n.is_read).length;
    const dot = $('#bellDot');
    if (dot) { dot.style.display = unread ? 'block' : 'none'; dot.textContent = unread; }
  } catch {}
}
async function openNotifications() {
  const list = await api('/notifications');
  modal('Thông báo', list.length ? list.map(n => `
    <div class="check" style="${n.is_read ? 'opacity:.55' : ''}">
      <span class="dot" style="background:${n.is_read ? 'var(--muted)' : 'var(--accent)'}"></span>
      <div style="flex:1"><span style="font-size:13px">${esc(n.message)}</span><br>
      <small style="color:var(--muted)">${new Date(n.created_at).toLocaleString('vi-VN')}</small></div>
    </div>`).join('') : '<p style="color:var(--muted)">Chưa có thông báo.</p>', () => {});
  await api('/notifications/read', { method: 'POST' });
  loadBell();
}

/* ---------- VIEW ROUTER ---------- */
function renderView() {
  const r = USER.role, v = $('#view');
  v.innerHTML = '<div class="card">Đang tải…</div>';
  const map = {
    admin:  [adminDashboard, adminApprovals, studentsList, adminUsers],
    sale:   [studentsList, saleAddStudent, saleCommission],
    ketoan: [ketoanLedger, ketoanForecast, ketoanPayroll],
    gv:     [gvAttendance, gvGrades],
    hoso:   [hosoList, hosoProgress, hosoFinance],
  };
  (map[r][TAB] || (() => v.innerHTML = '<div class="card">Trang trống</div>'))(v);
}

/* ============ ADMIN ============ */
async function adminDashboard(v) {
  const d = await api('/dashboard');
  const sCls = { 'Đang xử lý': 'n', 'Đã PV trường': 'b', 'Đã nộp lãnh sự': 'a', 'Đã PV lãnh sự': 'v', 'Đã có kết quả Visa': 'g' };
  const maxSale = Math.max(1, ...d.bySale.map(x => x.count));
  v.innerHTML = `
    <div class="grid stats">
      ${stat('Tổng học sinh', d.total, 'Toàn hệ thống', 'var(--blue)')}
      ${stat('Đã có Visa', d.visa, 'Hoàn tất hồ sơ', 'var(--accent2)')}
      ${stat('Chưa đóng tiền', d.unpaid, 'Khoản thu chờ', 'var(--amber)')}
      ${stat('Tổng đã thu', money(d.revenue), '', 'var(--accent)')}
    </div>
    <div class="grid two sect">
      <div class="card"><h2>Tuyển sinh theo Sale</h2>
        ${d.bySale.map(x => bar(x.full_name, x.count, maxSale, 'var(--accent)')).join('') || '<p style="color:var(--muted)">Chưa có dữ liệu</p>'}
        <h2 style="margin-top:22px">Số lượng theo chương trình</h2>
        ${d.byProgram.map(x => bar(x.program || '—', x.count, Math.max(1, ...d.byProgram.map(p => p.count)), 'var(--blue)')).join('')}
      </div>
      <div class="card"><h2>Tình trạng hồ sơ</h2>
        ${d.byStatus.filter(x => x.count > 0).map(x =>
          `<div style="display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--line)">
            <span class="pill ${sCls[x.status] || 'n'}">${esc(x.status)}</span><b>${x.count}</b></div>`).join('')}
      </div>
    </div>`;
}

async function adminApprovals(v) {
  const pays = await api('/payments');
  const pending = pays.filter(p => p.status === 'Chờ duyệt');
  v.innerHTML = `
    <div class="notice">⏳ ${pending.length} yêu cầu xin chậm / chia đợt đóng tiền đang chờ duyệt</div>
    <div class="card"><table><thead><tr><th>Học sinh</th><th>Đợt</th><th>Số tiền</th><th>Hạn</th><th>Trạng thái</th><th></th></tr></thead><tbody>
    ${pays.map(p => `<tr>
      <td>${esc(p.student_name)} <small style="color:var(--muted)">${esc(p.code)}</small></td>
      <td>${esc(p.installment)}</td><td>${money(p.amount)}</td><td>${p.due_date ? new Date(p.due_date).toLocaleDateString('vi-VN') : '—'}</td>
      <td>${payPill(p.status)}</td>
      <td>${p.status === 'Chờ duyệt'
        ? `<button class="btn green sm" data-ok="1" data-id="${p.id}">Duyệt</button> <button class="btn ghost sm" data-ok="0" data-id="${p.id}">Từ chối</button>`
        : ''}</td></tr>`).join('')}
    </tbody></table></div>`;
  v.querySelectorAll('[data-ok]').forEach(b => b.onclick = async () => {
    await api(`/payments/${b.dataset.id}/approve`, { method: 'POST', body: { approve: b.dataset.ok === '1' } });
    toast('Đã xử lý yêu cầu'); adminApprovals(v);
  });
}

async function adminUsers(v) {
  const users = await api('/users');
  v.innerHTML = `
    <div class="toolbar"><button class="btn" id="add">➕ Thêm nhân viên</button></div>
    <div class="card"><table><thead><tr><th>Họ tên</th><th>Đăng nhập</th><th>Vai trò</th><th>Trạng thái</th><th></th></tr></thead><tbody>
    ${users.map(u => `<tr>
      <td><b>${esc(u.full_name)}</b></td><td>${esc(u.username)}</td>
      <td><select data-role="${u.id}" class="rolesel" style="background:var(--panel2);border:1px solid var(--line);color:var(--ink);padding:6px;border-radius:8px;font-size:12px">
        ${Object.keys(ROLE_META).map(r => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${ROLE_META[r].name}</option>`).join('')}
      </select></td>
      <td>${u.active ? '<span class="pill g">Hoạt động</span>' : '<span class="pill n">Đã khóa</span>'}</td>
      <td><button class="btn ghost sm" data-del="${u.id}">${u.active ? 'Khóa' : 'Mở'}</button></td></tr>`).join('')}
    </tbody></table></div>`;
  v.querySelectorAll('.rolesel').forEach(s => s.onchange = async () => {
    const u = users.find(x => x.id == s.dataset.role);
    await api(`/users/${u.id}`, { method: 'PUT', body: { role: s.value, active: u.active } });
    toast('Đã đổi vai trò');
  });
  v.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    const u = users.find(x => x.id == b.dataset.del);
    await api(`/users/${u.id}`, { method: 'PUT', body: { role: u.role, active: !u.active } });
    toast('Đã cập nhật'); adminUsers(v);
  });
  $('#add').onclick = () => modal('Thêm nhân viên', `
    <div class="field"><label>Họ tên</label><input id="m_name"></div>
    <div class="row2"><div class="field"><label>Tên đăng nhập</label><input id="m_user"></div>
    <div class="field"><label>Mật khẩu</label><input id="m_pass" value="123456"></div></div>
    <div class="field"><label>Vai trò</label><select id="m_role">${Object.keys(ROLE_META).map(r => `<option value="${r}">${ROLE_META[r].name}</option>`).join('')}</select></div>
    <button class="btn" id="m_save">Lưu</button>`, () => {
      $('#m_save').onclick = async () => {
        try {
          await api('/users', { method: 'POST', body: { full_name: $('#m_name').value, username: $('#m_user').value, password: $('#m_pass').value, role: $('#m_role').value } });
          closeModal(); toast('Đã thêm nhân viên'); adminUsers(v);
        } catch (e) { alert(e.message); }
      };
    });
}

/* ============ STUDENTS (Sale + Admin) ============ */
async function studentsList(v) {
  const students = await api('/students');
  v.innerHTML = `
    <div class="grid stats" style="margin-bottom:8px">
      ${stat('Học sinh', students.length, USER.role === 'sale' ? 'Bạn quản lý' : 'Toàn bộ', 'var(--accent)')}
      ${stat('Chưa đóng tiền', students.filter(s => s.pay_status === 'Chưa đóng').length, 'Cần đôn đốc', 'var(--amber)')}
      ${stat('Đã có Visa', students.filter(s => s.app_status === 'Đã có kết quả Visa').length, '', 'var(--accent2)')}
    </div>
    <div class="toolbar"><input class="field search" id="srch" placeholder="🔍 Tìm theo tên / mã..." style="margin:0">
      ${USER.role === 'sale' ? '<button class="btn" id="quickAdd">➕ Thêm hồ sơ</button>' : ''}</div>
    <div class="card"><table><thead><tr><th>Học sinh</th><th>PHHS / Liên hệ</th><th>Chương trình</th><th>Hồ sơ</th><th>Học phí</th><th></th></tr></thead>
    <tbody id="stbody"></tbody></table></div>`;
  const draw = (list) => {
    $('#stbody').innerHTML = list.map(s => `<tr>
      <td><div class="stu"><div class="av">${esc(initials(s.name))}</div><div><b>${esc(s.name)}</b><small>${esc(s.code)} · ${esc(s.class_name || '')}</small></div></div></td>
      <td><b style="font-size:13px">${esc(s.parent_name || '—')}</b><br><small style="color:var(--muted)">${esc(s.phone || '')}</small></td>
      <td>${esc(s.program || '—')}</td><td>${appPill(s.app_status)}</td><td>${payPill(s.pay_status)}</td>
      <td><button class="btn ghost sm" data-view="${s.id}">Xem</button></td></tr>`).join('') || '<tr><td colspan="6" style="color:var(--muted);text-align:center;padding:30px">Chưa có học sinh nào</td></tr>';
    $('#stbody').querySelectorAll('[data-view]').forEach(b => b.onclick = () => studentDetail(b.dataset.view));
  };
  draw(students);
  $('#srch').oninput = (e) => {
    const k = e.target.value.toLowerCase();
    draw(students.filter(s => (s.name + s.code).toLowerCase().includes(k)));
  };
  if ($('#quickAdd')) $('#quickAdd').onclick = () => { TAB = 1; renderApp(); };
}

async function studentDetail(id) {
  const s = await api('/students/' + id);
  const docs = s.app?.docs || {};
  const canEdit = USER.role === 'sale' ? (s.consult_status !== 'Chốt HĐ') : false;
  modal(`Hồ sơ: ${esc(s.name)}`, `
    <div class="grid" style="grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px">
      <div><small style="color:var(--muted)">Mã HS</small><br><b>${esc(s.code)}</b></div>
      <div><small style="color:var(--muted)">Chương trình</small><br><b>${esc(s.program || '—')}</b></div>
      <div><small style="color:var(--muted)">GPA</small><br><b>${s.gpa ?? '—'}</b></div>
      <div><small style="color:var(--muted)">Quê quán</small><br><b>${esc(s.hometown || '—')}</b></div>
      <div><small style="color:var(--muted)">Tình trạng trước nhập học</small><br><b>${esc(s.prior_status || '—')}</b></div>
      <div><small style="color:var(--muted)">Chỉ số rủi ro</small><br>${riskPill(s.risk)}</div>
    </div>
    <h2 style="font-size:14px">Tiến độ hồ sơ</h2>
    ${timeline(s.app)}
    <h2 style="font-size:14px;margin-top:8px">Thanh toán</h2>
    ${(s.pays || []).map(p => `<div class="check"><span style="flex:1">${esc(p.installment)} — ${money(p.amount)}</span>${payPill(p.status)}</div>`).join('') || '<p style="color:var(--muted);font-size:13px">Chưa có</p>'}
    ${canEdit ? `<div style="margin-top:16px"><button class="btn ghost" id="editBtn">✎ Sửa liên hệ</button></div>` : ''}
  `, () => {
    if ($('#editBtn')) $('#editBtn').onclick = () => {
      closeModal();
      modal('Sửa thông tin liên hệ', `
        <div class="field"><label>SĐT</label><input id="e_phone" value="${esc(s.phone || '')}"></div>
        <div class="field"><label>Email học sinh</label><input id="e_email" value="${esc(s.email || '')}"></div>
        <div class="field"><label>Zalo</label><input id="e_zalo" value="${esc(s.zalo || '')}"></div>
        <div class="field"><label>Quê quán</label><input id="e_home" value="${esc(s.hometown || '')}"></div>
        <div class="field"><label>SĐT PHHS</label><input id="e_pp" value="${esc(s.parent_phone || '')}"></div>
        <div class="field"><label>Email PHHS</label><input id="e_pe" value="${esc(s.parent_email || '')}"></div>
        <button class="btn" id="e_save">Lưu</button>`, () => {
        $('#e_save').onclick = async () => {
          await api('/students/' + id, { method: 'PUT', body: { phone: $('#e_phone').value, email: $('#e_email').value, zalo: $('#e_zalo').value, hometown: $('#e_home').value, parent_phone: $('#e_pp').value, parent_email: $('#e_pe').value } });
          closeModal(); toast('Đã lưu'); renderView();
        };
      });
    };
  });
}

/* ============ SALE ============ */
function saleAddStudent(v) {
  v.innerHTML = `
    <div class="card" style="max-width:640px">
      <div class="upload" id="ocrBox" style="margin-bottom:16px;cursor:pointer">📷 Tải ảnh CCCD — AI tự quét (OCR) điền thông tin<br><small id="ocrHint">(bấm để chọn ảnh)</small>
        <input type="file" id="ocrFile" accept="image/*" style="display:none"></div>
      <div class="row2"><div class="field"><label>Họ tên học sinh *</label><input id="f_name"></div>
        <div class="field"><label>Ngày sinh</label><input id="f_dob" type="date"></div></div>
      <div class="row2"><div class="field"><label>SĐT</label><input id="f_phone"></div>
        <div class="field"><label>Email học sinh</label><input id="f_email" type="email" placeholder="để gửi HĐ qua email"></div></div>
      <div class="row2"><div class="field"><label>Zalo</label><input id="f_zalo"></div>
        <div class="field"><label>Quê quán</label><input id="f_home"></div></div>
      <div class="row2"><div class="field"><label>GPA</label><input id="f_gpa" type="number" step="0.1"></div>
        <div class="field"><label>Tình trạng trước nhập học</label><select id="f_prior"><option>Tốt nghiệp THPT</option><option>Đã đi làm</option><option>Quân nhân xuất ngũ</option><option>Khác</option></select></div></div>
      <div class="row2"><div class="field"><label>Họ tên PHHS</label><input id="f_pname"></div>
        <div class="field"><label>SĐT PHHS</label><input id="f_pphone"></div></div>
      <div class="field"><label>Email PHHS</label><input id="f_pemail" type="email" placeholder="nhận biên nhận, đánh giá, nhắc nợ"></div>
      <div class="row2"><div class="field"><label>Chương trình</label>
        <select id="f_prog"><option>D4-1 TOP1</option><option>D4-1 TOP3</option><option>D2-1 E-Visa</option><option>D2-2</option><option>D2-3</option><option>D2-6</option></select></div>
        <div class="field"><label>Lớp dự kiến</label><input id="f_class" value="KR-Sơ cấp 1"></div></div>
      <div class="field"><label>Tình trạng tư vấn</label><select id="f_cs"><option>Đang tư vấn</option><option>Hẹn gặp</option><option>Chốt HĐ</option></select></div>
      <button class="btn" id="f_save">📄 Tạo hồ sơ & gửi HĐ qua email</button>
    </div>`;
  // OCR
  $('#ocrBox').onclick = () => $('#ocrFile').click();
  $('#ocrFile').onchange = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    $('#ocrHint').textContent = 'Đang quét...';
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await api('/ocr', { method: 'POST', body: { image: reader.result } });
        if (res.data) {
          if (res.data.name) $('#f_name').value = res.data.name;
          if (res.data.dob) $('#f_dob').value = res.data.dob;
          if (res.data.hometown) $('#f_home').value = res.data.hometown;
        }
        $('#ocrHint').textContent = res.simulated ? '✓ Đã nhận ảnh (OCR mô phỏng — bật thật bằng OCR_API_KEY)' : '✓ Đã quét xong';
      } catch (er) { $('#ocrHint').textContent = 'Lỗi OCR: ' + er.message; }
    };
    reader.readAsDataURL(file);
  };
  $('#f_save').onclick = async () => {
    if (!$('#f_name').value.trim()) return alert('Nhập họ tên học sinh');
    const res = await api('/students', { method: 'POST', body: {
      name: $('#f_name').value, dob: $('#f_dob').value, phone: $('#f_phone').value, email: $('#f_email').value,
      parent_email: $('#f_pemail').value, zalo: $('#f_zalo').value, hometown: $('#f_home').value, gpa: $('#f_gpa').value,
      prior_status: $('#f_prior').value, parent_name: $('#f_pname').value, parent_phone: $('#f_pphone').value,
      program: $('#f_prog').value, class_name: $('#f_class').value, consult_status: $('#f_cs').value,
    } });
    const m = res.mail || {};
    toast(m.sent ? 'Đã tạo hồ sơ & GỬI EMAIL HĐ thật' : 'Đã tạo hồ sơ' + (m.simulated ? ' (email mô phỏng)' : ''));
    TAB = 0; renderApp();
  };
}

async function saleCommission(v) {
  const students = await api('/students');
  v.innerHTML = `
    <div class="grid stats">
      ${stat('Hoa hồng dự kiến', money(students.length * 3000000), 'Ước tính', 'var(--accent2)')}
      ${stat('HS đã chốt HĐ', students.filter(s => s.consult_status === 'Chốt HĐ').length, '', 'var(--accent)')}
      ${stat('Ngày dự kiến nhận', '15/06', '', 'var(--blue)')}
    </div>
    <div class="card sect"><h2>Chi tiết hoa hồng</h2><table><thead><tr><th>Học sinh</th><th>Trạng thái</th><th>Hoa hồng</th></tr></thead><tbody>
    ${students.map(s => `<tr><td>${esc(s.name)}</td><td>${s.consult_status === 'Chốt HĐ' ? '<span class="pill g">Đã chốt</span>' : '<span class="pill n">' + esc(s.consult_status) + '</span>'}</td><td>${s.consult_status === 'Chốt HĐ' ? money(3000000) : '—'}</td></tr>`).join('')}
    </tbody></table></div>`;
}

/* ============ KẾ TOÁN ============ */
async function ketoanLedger(v) {
  const pays = await api('/payments');
  const students = await api('/students');
  v.innerHTML = `
    <div class="grid stats">
      ${stat('Đã thu', money(pays.filter(p => p.status === 'Đã đóng').reduce((a, p) => a + Number(p.amount), 0)), '', 'var(--accent2)')}
      ${stat('Chưa thu', money(pays.filter(p => p.status === 'Chưa đóng').reduce((a, p) => a + Number(p.amount), 0)), '', 'var(--amber)')}
      ${stat('Chờ duyệt', pays.filter(p => p.status === 'Chờ duyệt').length, 'gửi quản lý', 'var(--blue)')}
    </div>
    <div class="grid two sect">
      <div class="card"><h2>Tạo Invoice thu/đóng tiền</h2>
        <div class="notice">⚙️ Hệ thống tự lên lịch theo timeline xử lý hồ sơ</div>
        <div class="field"><label>Học sinh</label><select id="p_stu">${students.map(s => `<option value="${s.id}">${esc(s.name)} — ${esc(s.code)}</option>`).join('')}</select></div>
        <div class="row2"><div class="field"><label>Đợt</label><select id="p_inst"><option>Đợt 1</option><option>Đợt 2 (PV trường)</option><option>Đợt 3</option></select></div>
          <div class="field"><label>Số tiền</label><input id="p_amt" type="number" value="35000000"></div></div>
        <div class="field"><label>Hạn đóng</label><input id="p_due" type="date"></div>
        <button class="btn" id="p_create">＋ Tạo Invoice</button>
      </div>
      <div class="card"><h2>Sổ quỹ & Cảnh báo nợ</h2>
        <table><thead><tr><th>HS</th><th>Số tiền</th><th>Thao tác</th></tr></thead><tbody id="pbody"></tbody></table>
      </div>
    </div>`;
  const drawPays = (list) => {
    $('#pbody').innerHTML = list.map(p => `<tr>
      <td style="font-size:13px">${esc(p.student_name)}</td><td>${money(p.amount)}</td>
      <td>${p.status === 'Đã đóng' ? payPill(p.status)
        : `<button class="btn green sm" data-confirm="${p.id}">✓ Thu</button>
           <button class="btn amber sm" data-remind="${p.id}">🔔 Nhắc</button>
           <button class="btn ghost sm" data-delay="${p.id}">Chậm</button>`}</td></tr>`).join('');
    $('#pbody').querySelectorAll('[data-confirm]').forEach(b => b.onclick = async () => {
      const res = await api(`/payments/${b.dataset.confirm}/confirm`, { method: 'POST' });
      toast('Đã thu — xuất ' + res.invoice + (res.simulated ? ' (mô phỏng)' : '')); ketoanLedger(v);
    });
    $('#pbody').querySelectorAll('[data-remind]').forEach(b => b.onclick = async () => {
      const res = await api(`/payments/${b.dataset.remind}/remind`, { method: 'POST' });
      const m = res.mail || {};
      toast(m.sent ? 'Đã GỬI EMAIL nhắc nợ thật' : (m.reason || 'Đã ghi nhận (email mô phỏng)'));
    });
    $('#pbody').querySelectorAll('[data-delay]').forEach(b => b.onclick = async () => {
      await api(`/payments/${b.dataset.delay}/request-delay`, { method: 'POST' });
      toast('Đã gửi yêu cầu duyệt'); ketoanLedger(v);
    });
  };
  drawPays(pays);
  $('#p_create').onclick = async () => {
    await api('/payments', { method: 'POST', body: { student_id: +$('#p_stu').value, installment: $('#p_inst').value, amount: +$('#p_amt').value, due_date: $('#p_due').value } });
    toast('Đã tạo invoice'); ketoanLedger(v);
  };
}

function ketoanForecast(v) {
  v.innerHTML = `
    <div class="grid two">
      <div class="card"><h2>Dự thu / Dự chi (đầu tháng)</h2>
        <div class="notice">📅 Dự báo trước 30 ngày — có thể chỉnh khi phát sinh</div>
        <div class="row2"><div class="field"><label>Dự thu tháng</label><input value="2.450.000.000 ₫"></div>
          <div class="field"><label>Dự chi tháng</label><input value="980.000.000 ₫"></div></div>
        <button class="btn">Lưu dự toán</button>
      </div>
      <div id="fileMgr"></div>
    </div>`;
  fileManager($('#fileMgr'), 'ketoan', 'File kế toán (Excel dự thu/chi, chứng từ...)');
}

async function ketoanPayroll(v) {
  const users = await api('/users').catch(() => []);
  v.innerHTML = `
    <div class="card"><h2>Bảng lương & hoa hồng (tháng này)</h2>
      <table><thead><tr><th>Nhân viên</th><th>Chấm công</th><th>Lương CB</th><th>Hoa hồng</th><th>Tổng</th></tr></thead><tbody>
      ${(users.length ? users : [{ full_name: 'Trần Thu Hà', role: 'sale' }]).map(u => `<tr>
        <td>${esc(u.full_name)}</td><td>26 công</td><td>${money(12000000)}</td>
        <td>${u.role === 'sale' ? money(9000000) : '—'}</td>
        <td><b>${money(12000000 + (u.role === 'sale' ? 9000000 : 0))}</b></td></tr>`).join('')}
      </tbody></table>
      <div style="margin-top:16px;display:flex;gap:10px"><button class="btn">📤 Xuất báo cáo tháng</button><button class="btn ghost">Báo cáo quý</button></div>
    </div>`;
}

/* ============ GIÁO VIÊN ============ */
async function gvAttendance(v) {
  const students = await api('/students');
  v.innerHTML = `
    <div class="card"><h2>Điểm danh hôm nay (${new Date().toLocaleDateString('vi-VN')})</h2>
      <div id="attlist">${students.map(s => `
        <div class="check">
          <div class="cbox on" data-att="${s.id}">✓</div>
          <div style="flex:1"><b style="font-size:13px">${esc(s.name)}</b><br><small style="color:var(--muted)">${esc(s.class_name || '')}</small></div>
          <select data-note="${s.id}" style="width:130px;background:var(--panel2);border:1px solid var(--line);color:var(--ink);padding:6px;border-radius:8px;font-size:12px">
            <option value="">Có mặt</option><option value="Vắng có phép">Vắng phép</option><option value="Vắng không phép">Vắng KP</option></select>
        </div>`).join('')}</div>
      <button class="btn" id="saveAtt" style="margin-top:16px">Lưu điểm danh</button>
    </div>`;
  const state = {}; students.forEach(s => state[s.id] = true);
  v.querySelectorAll('[data-att]').forEach(b => b.onclick = () => {
    const id = b.dataset.att; state[id] = !state[id];
    b.classList.toggle('on', state[id]); b.textContent = state[id] ? '✓' : '';
  });
  $('#saveAtt').onclick = async () => {
    const records = students.map(s => ({ student_id: s.id, present: state[s.id], note: v.querySelector(`[data-note="${s.id}"]`).value }));
    await api('/attendance', { method: 'POST', body: { records } });
    toast('Đã lưu điểm danh & thông báo quản lý');
  };
}

async function gvGrades(v) {
  const students = await api('/students');
  v.innerHTML = `
    <div class="card" style="max-width:560px"><h2>Chấm điểm & đánh giá</h2>
      <div class="field"><label>Học sinh</label><select id="g_stu">${students.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></div>
      <div class="row2"><div class="field"><label>Điểm thi định kỳ</label><input id="g_test" type="number" placeholder="0-100"></div>
        <div class="field"><label>Mock-interview</label><input id="g_mock" type="number" placeholder="0-100"></div></div>
      <div class="field"><label>Lỗi kỷ luật (trừ chuyên cần)</label>
        <select id="g_disc"><option value="">— Không —</option><option>Hút thuốc</option><option>Đi muộn</option><option>Không làm bài tập</option><option>Trốn tự học</option></select></div>
      <div class="field"><label>Đánh giá cuối tuần → gửi QL, Sale, PHHS</label><textarea id="g_cmt" rows="3"></textarea></div>
      <button class="btn" id="g_save">Lưu & gửi thông báo</button>
    </div>`;
  $('#g_save').onclick = async () => {
    await api('/grades', { method: 'POST', body: { student_id: +$('#g_stu').value, test_score: $('#g_test').value, mock_interview: $('#g_mock').value, discipline: $('#g_disc').value, comment: $('#g_cmt').value } });
    toast('Đã lưu & gửi đánh giá'); gvGrades(v);
  };
}

/* ============ HỒ SƠ ============ */
async function hosoList(v) {
  const students = await api('/students');
  v.innerHTML = `
    <div class="grid stats">
      ${stat('Hồ sơ đang xử lý', students.filter(s => s.app_status !== 'Đã có kết quả Visa').length, '', 'var(--amber)')}
      ${stat('Đã có Visa', students.filter(s => s.app_status === 'Đã có kết quả Visa').length, '', 'var(--accent2)')}
      ${stat('Tổng hồ sơ', students.length, '', 'var(--blue)')}
    </div>
    <div class="card sect"><table><thead><tr><th>Học sinh</th><th>Chương trình</th><th>Trạng thái</th><th></th></tr></thead><tbody>
    ${students.map(s => `<tr><td><div class="stu"><div class="av">${esc(initials(s.name))}</div><div><b>${esc(s.name)}</b><small>${esc(s.code)}</small></div></div></td>
      <td>${esc(s.program || '—')}</td><td>${appPill(s.app_status)}</td>
      <td><button class="btn ghost sm" data-prog="${s.id}">Xử lý</button></td></tr>`).join('')}
    </tbody></table></div>`;
  v.querySelectorAll('[data-prog]').forEach(b => b.onclick = () => hosoEdit(b.dataset.prog, v));
}

const DOC_LIST = ['Học bạ', 'Bằng tốt nghiệp', 'Bảng điểm', 'Giấy khai sinh', 'CT07', 'CCCD bố mẹ', 'Hộ chiếu', 'CM thu nhập'];
const APP_STATES = ['Đang xử lý', 'Đã PV trường', 'Đã nộp lãnh sự', 'Đã PV lãnh sự', 'Đã có kết quả Visa'];

async function hosoProgress(v) { hosoList(v); }

async function hosoEdit(id, v) {
  const s = await api('/students/' + id);
  const docs = { ...(s.app?.docs || {}) };
  DOC_LIST.forEach(d => { if (!(d in docs)) docs[d] = false; });
  modal(`Xử lý hồ sơ: ${esc(s.name)}`, `
    <h2 style="font-size:14px">Check-list giấy tờ</h2>
    <div id="doclist">${DOC_LIST.map(d => `<div class="check"><div class="cbox ${docs[d] ? 'on' : ''}" data-doc="${esc(d)}">${docs[d] ? '✓' : ''}</div><span style="flex:1">${esc(d)}</span><span class="pill ${docs[d] ? 'g' : 'n'}" data-pill="${esc(d)}">${docs[d] ? 'Đã nộp' : 'Chưa nộp'}</span></div>`).join('')}</div>
    <div class="field" style="margin-top:16px"><label>Trạng thái hồ sơ</label>
      <select id="h_status">${APP_STATES.map(x => `<option ${s.app?.status === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
    <div class="field"><label>Ngày nộp lãnh sự (tự tính kết quả Visa +30 ngày)</label><input id="h_consul" type="date" value="${s.app?.submit_consulate_date ? s.app.submit_consulate_date.slice(0,10) : ''}"></div>
    <button class="btn" id="h_save">Lưu tiến độ</button>
    <div id="hosoFiles" style="margin-top:18px"></div>
  `, () => {
    fileManager($('#hosoFiles'), 'hoso', 'Giấy tờ scan của học sinh', id);
    const cur = { ...docs };
    document.querySelectorAll('[data-doc]').forEach(b => b.onclick = () => {
      const d = b.dataset.doc; cur[d] = !cur[d];
      b.classList.toggle('on', cur[d]); b.textContent = cur[d] ? '✓' : '';
      const pill = document.querySelector(`[data-pill="${CSS.escape(d)}"]`);
      pill.className = 'pill ' + (cur[d] ? 'g' : 'n'); pill.textContent = cur[d] ? 'Đã nộp' : 'Chưa nộp';
    });
    $('#h_save').onclick = async () => {
      await api('/applications/' + id, { method: 'PUT', body: { docs: cur, status: $('#h_status').value, submit_consulate_date: $('#h_consul').value || undefined } });
      closeModal(); toast('Đã cập nhật & gửi thông báo'); renderView();
    };
  });
}

async function hosoFinance(v) {
  const students = await api('/students');
  v.innerHTML = `
    <div class="card" style="max-width:560px"><h2>Thẩm định tài chính → chỉ số rủi ro R</h2>
      <div class="field"><label>Học sinh</label><select id="fi_stu">${students.map(s => `<option value="${s.id}">${esc(s.name)} — rủi ro hiện tại: ${esc(s.risk)}</option>`).join('')}</select></div>
      <div class="field"><label>Nghề nghiệp bố/mẹ</label><input id="fi_job" placeholder="VD: Kinh doanh tự do"></div>
      <div class="field"><label>Thu nhập thực / tháng (₫)</label><input id="fi_inc" type="number" placeholder="VD: 25000000"></div>
      <button class="btn" id="fi_save">Tính chỉ số rủi ro R</button>
      <div id="fi_result" style="margin-top:16px"></div>
    </div>`;
  $('#fi_save').onclick = async () => {
    const res = await api('/students/' + $('#fi_stu').value + '/finance', { method: 'POST', body: { parent_job: $('#fi_job').value, parent_income: $('#fi_inc').value } });
    $('#fi_result').innerHTML = `<div class="notice">Chỉ số rủi ro tính ra: ${riskPill(res.risk)}</div>`;
    toast('Đã thẩm định & cập nhật');
  };
}

/* ---------- UI helpers ---------- */
function stat(lbl, num, sub, color) {
  return `<div class="card stat"><div class="lbl"><span class="dot" style="background:${color}"></span>${esc(lbl)}</div>
    <div class="num">${esc(num)}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>`;
}
function bar(nm, val, max, color) {
  return `<div class="barrow"><div class="nm">${esc(nm)}</div><div class="track"><div class="fill" style="width:${(val / max * 100)}%;background:${color}"></div></div><div class="vl">${val}</div></div>`;
}
function payPill(s) {
  if (s === 'Đã đóng') return '<span class="pill g">● Đã đóng</span>';
  if (s === 'Chờ duyệt') return '<span class="pill b">● Chờ duyệt</span>';
  if (s === 'Xin chậm') return '<span class="pill a">● Xin chậm</span>';
  return '<span class="pill r">● Chưa đóng</span>';
}
function appPill(s) {
  const m = { 'Đang xử lý': 'n', 'Đã PV trường': 'b', 'Đã nộp lãnh sự': 'a', 'Đã PV lãnh sự': 'v', 'Đã có kết quả Visa': 'g' };
  return `<span class="pill ${m[s] || 'n'}">${esc(s || '—')}</span>`;
}
function riskPill(r) {
  const c = r === 'Thấp' ? 'g' : r === 'Cao' ? 'r' : r === 'Trung bình' ? 'a' : 'n';
  return `<span class="pill ${c}">${esc(r)}</span>`;
}
function timeline(app) {
  if (!app) return '<p style="color:var(--muted);font-size:13px">Chưa có hồ sơ</p>';
  const steps = [
    { t: 'Nhập học / thu hồ sơ', states: ['Đang xử lý', 'Đã PV trường', 'Đã nộp lãnh sự', 'Đã PV lãnh sự', 'Đã có kết quả Visa'] },
    { t: 'Phỏng vấn trường', states: ['Đã PV trường', 'Đã nộp lãnh sự', 'Đã PV lãnh sự', 'Đã có kết quả Visa'] },
    { t: 'Nộp hồ sơ lãnh sự', states: ['Đã nộp lãnh sự', 'Đã PV lãnh sự', 'Đã có kết quả Visa'] },
    { t: 'Phỏng vấn lãnh sự', states: ['Đã PV lãnh sự', 'Đã có kết quả Visa'] },
    { t: 'Kết quả Visa', states: ['Đã có kết quả Visa'] },
  ];
  const idx = steps.findIndex(st => !st.states.includes(app.status));
  return `<ul class="tl">${steps.map((st, i) => {
    const cls = st.states.includes(app.status) ? 'done' : (i === (idx === -1 ? steps.length : idx) ? 'now' : '');
    let sub = '';
    if (i === 4 && app.visa_result_date) sub = 'Dự kiến: ' + new Date(app.visa_result_date).toLocaleDateString('vi-VN');
    return `<li class="${cls}"><b>${st.t}</b>${sub ? `<small>${sub}</small>` : ''}</li>`;
  }).join('')}</ul>`;
}

/* ---------- FILE MANAGER (upload/list/download/delete) ---------- */
async function fileManager(el, category, title, studentId) {
  el.className = 'card';
  el.innerHTML = `<h2>${esc(title)}</h2>
    <div class="upload" id="fmDrop" style="margin-bottom:14px;cursor:pointer">⬆️ Bấm để chọn file tải lên<br><small>(Excel, PDF, ảnh... tối đa 20MB)</small>
      <input type="file" id="fmInput" style="display:none"></div>
    <div id="fmList" style="font-size:13px">Đang tải...</div>`;
  const q = new URLSearchParams({ category });
  if (studentId) q.set('student_id', studentId);
  const draw = (files) => {
    $('#fmList', el).innerHTML = files.length ? files.map(f => `
      <div class="check">
        <span style="flex:1">📄 ${esc(f.original_name)}<br><small style="color:var(--muted)">${(f.size_bytes / 1024).toFixed(0)} KB · ${esc(f.uploader || '')} · ${new Date(f.created_at).toLocaleDateString('vi-VN')}</small></span>
        <a class="btn ghost sm" href="/api/files/${f.id}/download" target="_blank" data-dl="${f.id}">Tải</a>
        <button class="btn ghost sm" data-del="${f.id}">Xóa</button>
      </div>`).join('') : '<p style="color:var(--muted)">Chưa có file nào.</p>';
    // download cần token -> dùng fetch blob
    $('#fmList', el).querySelectorAll('[data-dl]').forEach(a => a.onclick = async (e) => {
      e.preventDefault();
      const resp = await fetch(a.href, { headers: { Authorization: 'Bearer ' + TOKEN } });
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url; link.download = files.find(x => x.id == a.dataset.dl).original_name;
      link.click(); URL.revokeObjectURL(url);
    });
    $('#fmList', el).querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      if (!confirm('Xóa file này?')) return;
      await api('/files/' + b.dataset.del, { method: 'DELETE' });
      toast('Đã xóa file'); load();
    });
  };
  const load = async () => { try { draw(await api('/files?' + q.toString())); } catch (e) { $('#fmList', el).textContent = e.message; } };
  $('#fmDrop', el).onclick = () => $('#fmInput', el).click();
  $('#fmInput', el).onchange = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    const fd = new FormData();
    fd.append('file', file); fd.append('category', category);
    if (studentId) fd.append('student_id', studentId);
    try { await apiUpload('/files', fd); toast('Đã tải lên'); load(); }
    catch (er) { alert(er.message); }
  };
  load();
}

/* ---------- MODAL ---------- */
function modal(title, html, after) {
  closeModal();
  const bg = document.createElement('div');
  bg.className = 'modal-bg'; bg.id = 'modalBg';
  bg.innerHTML = `<div class="modal"><button class="modal-close" id="modalClose">✕</button><h2>${esc(title)}</h2>${html}</div>`;
  document.body.appendChild(bg);
  $('#modalClose').onclick = closeModal;
  bg.onclick = (e) => { if (e.target === bg) closeModal(); };
  if (after) after();
}
function closeModal() { const m = $('#modalBg'); if (m) m.remove(); }

/* ---------- BOOT ---------- */
(async function boot() {
  if (TOKEN && USER) {
    try { await api('/me'); renderApp(); }
    catch { logout(); }
  } else renderLogin();
})();
