import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { q } from '../db.js';
import { sign, auth, allow } from '../auth.js';
import { sendEmail, ocrCccd, issueEInvoice, STATUS } from '../integrations.js';

const r = Router();

const notify = (role, msg) =>
  q('INSERT INTO notifications(to_role,message) VALUES($1,$2)', [role, msg]).catch(() => {});

/* ---------------- AUTH ---------------- */
r.post('/login', async (req, res) => {
  const { username, password } = req.body;
  const { rows } = await q('SELECT * FROM users WHERE username=$1 AND active=TRUE', [username]);
  const u = rows[0];
  if (!u || !bcrypt.compareSync(password || '', u.password_hash))
    return res.status(401).json({ error: 'Sai tài khoản hoặc mật khẩu' });
  res.json({ token: sign(u), user: { id: u.id, name: u.full_name, role: u.role } });
});

r.get('/me', auth, (req, res) => res.json(req.user));

/* ---------------- DASHBOARD ---------------- */
r.get('/dashboard', auth, async (req, res) => {
  const total = (await q('SELECT count(*) FROM students')).rows[0].count;
  const visa = (await q("SELECT count(*) FROM applications WHERE status='Đã có kết quả Visa'")).rows[0].count;
  const unpaid = (await q("SELECT count(*) FROM payments WHERE status='Chưa đóng'")).rows[0].count;
  const byStatus = (await q('SELECT status, count(*)::int FROM applications GROUP BY status')).rows;
  const byProgram = (await q('SELECT program, count(*)::int FROM students GROUP BY program')).rows;
  const bySale = (await q(
    `SELECT u.full_name, count(s.id)::int FROM users u
     LEFT JOIN students s ON s.sale_id=u.id WHERE u.role='sale' GROUP BY u.full_name`
  )).rows;
  const revenue = (await q("SELECT COALESCE(sum(amount),0) FROM payments WHERE status='Đã đóng'")).rows[0].coalesce;
  res.json({ total, visa, unpaid, byStatus, byProgram, bySale, revenue });
});

/* ---------------- STUDENTS ---------------- */
// Sale chỉ thấy HS mình quản lý; vai trò khác thấy hết
r.get('/students', auth, async (req, res) => {
  let sql = `SELECT s.*, u.full_name AS sale_name,
             a.status AS app_status,
             (SELECT status FROM payments p WHERE p.student_id=s.id ORDER BY id LIMIT 1) AS pay_status
             FROM students s
             LEFT JOIN users u ON u.id=s.sale_id
             LEFT JOIN applications a ON a.student_id=s.id`;
  const params = [];
  if (req.user.role === 'sale') { sql += ' WHERE s.sale_id=$1'; params.push(req.user.id); }
  sql += ' ORDER BY s.id';
  res.json((await q(sql, params)).rows);
});

r.get('/students/:id', auth, async (req, res) => {
  const s = (await q('SELECT * FROM students WHERE id=$1', [req.params.id])).rows[0];
  if (!s) return res.status(404).json({ error: 'Không tìm thấy' });
  const app = (await q('SELECT * FROM applications WHERE student_id=$1', [req.params.id])).rows[0];
  const pays = (await q('SELECT * FROM payments WHERE student_id=$1 ORDER BY id', [req.params.id])).rows;
  const grades = (await q('SELECT * FROM grades WHERE student_id=$1 ORDER BY id DESC', [req.params.id])).rows;
  res.json({ ...s, app, pays, grades });
});

// Sale tạo hồ sơ mới
r.post('/students', auth, allow('sale', 'admin'), async (req, res) => {
  const b = req.body;
  const code = 'HS' + String(Date.now()).slice(-6);
  const s = (await q(
    `INSERT INTO students(code,name,dob,phone,email,parent_email,zalo,hometown,gpa,prior_status,parent_name,parent_phone,program,class_name,sale_id,consult_status)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *`,
    [code, b.name, b.dob || null, b.phone, b.email || null, b.parent_email || null, b.zalo, b.hometown, b.gpa || null, b.prior_status,
     b.parent_name, b.parent_phone, b.program, b.class_name, req.user.id, b.consult_status || 'Đang tư vấn']
  )).rows[0];
  await q('INSERT INTO applications(student_id,status) VALUES($1,$2)', [s.id, 'Đang xử lý']);
  notify('hoso', `Hồ sơ mới: ${b.name} (${code}) vừa được tạo`);

  // Gửi email hợp đồng (thật nếu đã cấu hình Gmail)
  let mail = { sent: false };
  const to = b.email || b.parent_email;
  if (to) {
    mail = await sendEmail({
      to,
      subject: `[Du học Hàn Quốc] Tiếp nhận hồ sơ ${b.name} - ${code}`,
      html: `<h2>Xin chào ${b.name},</h2>
        <p>Trung tâm đã tiếp nhận hồ sơ đăng ký du học của bạn.</p>
        <ul>
          <li>Mã hồ sơ: <b>${code}</b></li>
          <li>Chương trình: <b>${b.program || '-'}</b></li>
          <li>Lớp dự kiến: <b>${b.class_name || '-'}</b></li>
        </ul>
        <p>Tư vấn viên phụ trách: <b>${req.user.name}</b>.</p>
        <p>Hợp đồng và lịch đóng học phí sẽ được gửi trong thư tiếp theo.</p>
        <p>Trân trọng.</p>`,
    });
  }
  res.json({ ...s, mail });
});

// Sửa thông tin (Sale: chỉ HS mình quản lý, trước khi ký HĐ)
r.put('/students/:id', auth, async (req, res) => {
  const s = (await q('SELECT * FROM students WHERE id=$1', [req.params.id])).rows[0];
  if (!s) return res.status(404).json({ error: 'Không tìm thấy' });
  if (req.user.role === 'sale') {
    if (s.sale_id !== req.user.id) return res.status(403).json({ error: 'Chỉ sửa được HS bạn quản lý' });
    if (s.consult_status === 'Chốt HĐ') return res.status(403).json({ error: 'Đã ký HĐ — không thể sửa' });
  }
  const b = req.body;
  await q(
    `UPDATE students SET phone=$1,zalo=$2,hometown=$3,parent_phone=$4,email=$5,parent_email=$6 WHERE id=$7`,
    [b.phone ?? s.phone, b.zalo ?? s.zalo, b.hometown ?? s.hometown, b.parent_phone ?? s.parent_phone,
     b.email ?? s.email, b.parent_email ?? s.parent_email, s.id]
  );
  res.json({ ok: true });
});

/* ---------------- APPLICATIONS (Hồ sơ) ---------------- */
r.put('/applications/:studentId', auth, allow('hoso', 'admin'), async (req, res) => {
  const b = req.body;
  const sets = [], vals = [];
  let i = 1;
  for (const k of ['status', 'enroll_date', 'submit_school_date', 'interview_school_date', 'submit_consulate_date']) {
    if (b[k] !== undefined) { sets.push(`${k}=$${i++}`); vals.push(b[k] || null); }
  }
  if (b.docs !== undefined) { sets.push(`docs=$${i++}`); vals.push(JSON.stringify(b.docs)); }
  // Tự tính ngày có kết quả Visa = ngày nộp lãnh sự + 30 ngày
  if (b.submit_consulate_date) {
    sets.push(`visa_result_date=$${i++}`);
    vals.push(new Date(new Date(b.submit_consulate_date).getTime() + 30 * 864e5).toISOString().slice(0, 10));
  }
  sets.push(`updated_at=now()`);
  vals.push(req.params.studentId);
  await q(`UPDATE applications SET ${sets.join(',')} WHERE student_id=$${i}`, vals);
  if (b.status) notify('admin', `Hồ sơ HS#${req.params.studentId} chuyển sang: ${b.status}`);
  res.json({ ok: true });
});

// Thẩm định tài chính -> tính chỉ số rủi ro R
r.post('/students/:id/finance', auth, allow('hoso', 'admin'), async (req, res) => {
  const { parent_job, parent_income } = req.body;
  const inc = Number(parent_income) || 0;
  const risk = inc >= 30000000 ? 'Thấp' : inc >= 15000000 ? 'Trung bình' : 'Cao';
  await q('UPDATE students SET parent_job=$1,parent_income=$2,risk=$3 WHERE id=$4',
    [parent_job, inc, risk, req.params.id]);
  res.json({ risk });
});

/* ---------------- PAYMENTS (Kế toán) ---------------- */
r.get('/payments', auth, async (req, res) => {
  res.json((await q(
    `SELECT p.*, s.name AS student_name, s.code FROM payments p
     JOIN students s ON s.id=p.student_id ORDER BY p.id DESC`
  )).rows);
});

r.post('/payments', auth, allow('ketoan', 'admin'), async (req, res) => {
  const b = req.body;
  const p = (await q(
    `INSERT INTO payments(student_id,installment,amount,due_date,status) VALUES($1,$2,$3,$4,'Chưa đóng') RETURNING *`,
    [b.student_id, b.installment, b.amount, b.due_date || null]
  )).rows[0];
  res.json(p);
});

// Xác nhận thu -> xuất hóa đơn điện tử (thật nếu có cấu hình)
r.post('/payments/:id/confirm', auth, allow('ketoan', 'admin'), async (req, res) => {
  const p = (await q(
    `SELECT p.*, s.name AS student_name, s.email, s.parent_email FROM payments p
     JOIN students s ON s.id=p.student_id WHERE p.id=$1`, [req.params.id])).rows[0];
  if (!p) return res.status(404).json({ error: 'Không tìm thấy thanh toán' });
  await q("UPDATE payments SET status='Đã đóng' WHERE id=$1", [req.params.id]);
  const inv = await issueEInvoice({ studentName: p.student_name, amount: p.amount, installment: p.installment });
  notify('sale', `Đã thu tiền ${p.installment} của ${p.student_name}`);
  // Gửi biên nhận qua email
  const to = p.email || p.parent_email;
  if (to) await sendEmail({
    to, subject: `[Du học Hàn Quốc] Biên nhận học phí ${p.installment}`,
    html: `<p>Trung tâm xác nhận đã thu <b>${Number(p.amount).toLocaleString('vi-VN')} ₫</b> (${p.installment}) của học viên <b>${p.student_name}</b>.</p>
           <p>Số hóa đơn: <b>${inv.number}</b></p><p>Cảm ơn quý phụ huynh và học viên.</p>`,
  });
  res.json({ ok: true, invoice: inv.number, simulated: inv.simulated });
});

// Xin chậm/chia đợt -> chờ admin duyệt
r.post('/payments/:id/request-delay', auth, allow('ketoan'), async (req, res) => {
  await q("UPDATE payments SET status='Chờ duyệt' WHERE id=$1", [req.params.id]);
  notify('admin', `Yêu cầu chậm/chia đợt đóng cho thanh toán #${req.params.id}`);
  res.json({ ok: true });
});

// Admin duyệt đặc cách
r.post('/payments/:id/approve', auth, allow('admin'), async (req, res) => {
  const ok = req.body.approve;
  await q('UPDATE payments SET approved=$1,status=$2 WHERE id=$3',
    [ok, ok ? 'Xin chậm' : 'Chưa đóng', req.params.id]);
  notify('ketoan', `Yêu cầu #${req.params.id} đã ${ok ? 'được DUYỆT' : 'bị từ chối'}`);
  res.json({ ok: true });
});

/* ---------------- ATTENDANCE & GRADES (Giáo viên) ---------------- */
r.post('/attendance', auth, allow('gv', 'admin'), async (req, res) => {
  const list = req.body.records || [];
  for (const rec of list) {
    await q('INSERT INTO attendance(student_id,present,note,recorded_by) VALUES($1,$2,$3,$4)',
      [rec.student_id, rec.present, rec.note || '', req.user.id]);
  }
  notify('admin', `GV đã điểm danh ${list.length} học sinh`);
  res.json({ ok: true });
});

r.post('/grades', auth, allow('gv', 'admin'), async (req, res) => {
  const b = req.body;
  await q('INSERT INTO grades(student_id,test_score,mock_interview,discipline,comment) VALUES($1,$2,$3,$4,$5)',
    [b.student_id, b.test_score || null, b.mock_interview || null, b.discipline || '', b.comment || '']);
  const s = (await q('SELECT name,email,parent_email FROM students WHERE id=$1', [b.student_id])).rows[0];
  notify('sale', `Có đánh giá mới cho ${s?.name || 'HS#' + b.student_id}`);
  notify('admin', `GV cập nhật điểm/đánh giá ${s?.name || 'HS#' + b.student_id}`);
  // Gửi đánh giá cuối tuần qua email cho PHHS
  const to = s?.parent_email || s?.email;
  let mail = { sent: false };
  if (to) mail = await sendEmail({
    to, subject: `[Du học Hàn Quốc] Đánh giá học tập - ${s.name}`,
    html: `<h3>Đánh giá học viên ${s.name}</h3>
      <ul>
        <li>Điểm thi định kỳ: <b>${b.test_score ?? '-'}</b></li>
        <li>Mock-interview: <b>${b.mock_interview ?? '-'}</b></li>
        ${b.discipline ? `<li>Lưu ý kỷ luật: <b>${b.discipline}</b></li>` : ''}
      </ul>
      <p>${(b.comment || '').replace(/</g, '&lt;')}</p>
      <p>Trân trọng, ${req.user.name}</p>`,
  });
  res.json({ ok: true, mail });
});

// Nhắc nợ học phí qua email
r.post('/payments/:id/remind', auth, allow('ketoan', 'admin'), async (req, res) => {
  const p = (await q(
    `SELECT p.*, s.name AS student_name, s.email, s.parent_email FROM payments p
     JOIN students s ON s.id=p.student_id WHERE p.id=$1`, [req.params.id])).rows[0];
  if (!p) return res.status(404).json({ error: 'Không tìm thấy' });
  const to = p.parent_email || p.email;
  const mail = await sendEmail({
    to,
    subject: `[Du học Hàn Quốc] Nhắc đóng học phí ${p.installment}`,
    html: `<p>Kính gửi quý phụ huynh của học viên <b>${p.student_name}</b>,</p>
      <p>Trung tâm xin nhắc khoản học phí <b>${Number(p.amount).toLocaleString('vi-VN')} ₫</b> (${p.installment})
      ${p.due_date ? 'đến hạn ngày <b>' + new Date(p.due_date).toLocaleDateString('vi-VN') + '</b>' : ''} chưa được thanh toán.</p>
      <p>Mong quý phụ huynh sắp xếp hoàn tất. Xin cảm ơn.</p>`,
  });
  notify('sale', `Đã gửi nhắc nợ cho ${p.student_name}`);
  res.json({ ok: true, mail });
});

/* ---------------- USERS (Admin - quản lý nhân sự) ---------------- */
r.get('/users', auth, allow('admin'), async (req, res) => {
  res.json((await q('SELECT id,username,full_name,role,active FROM users ORDER BY id')).rows);
});

r.post('/users', auth, allow('admin'), async (req, res) => {
  const b = req.body;
  try {
    const u = (await q(
      'INSERT INTO users(username,password_hash,full_name,role) VALUES($1,$2,$3,$4) RETURNING id,username,full_name,role,active',
      [b.username, bcrypt.hashSync(b.password || '123456', 10), b.full_name, b.role]
    )).rows[0];
    res.json(u);
  } catch {
    res.status(400).json({ error: 'Tên đăng nhập đã tồn tại' });
  }
});

r.put('/users/:id', auth, allow('admin'), async (req, res) => {
  await q('UPDATE users SET role=$1,active=$2 WHERE id=$3',
    [req.body.role, req.body.active, req.params.id]);
  res.json({ ok: true });
});

r.delete('/users/:id', auth, allow('admin'), async (req, res) => {
  await q('UPDATE users SET active=FALSE WHERE id=$1', [req.params.id]);
  res.json({ ok: true });
});

/* ---------------- NOTIFICATIONS ---------------- */
r.get('/notifications', auth, async (req, res) => {
  res.json((await q(
    'SELECT * FROM notifications WHERE to_role=$1 OR to_role IS NULL ORDER BY id DESC LIMIT 30',
    [req.user.role]
  )).rows);
});

r.post('/notifications/read', auth, async (req, res) => {
  await q('UPDATE notifications SET is_read=TRUE WHERE to_role=$1 OR to_role IS NULL', [req.user.role]);
  res.json({ ok: true });
});

/* ---------------- OCR CCCD ---------------- */
r.post('/ocr', auth, allow('sale', 'hoso', 'admin'), async (req, res) => {
  const result = await ocrCccd(req.body.image);
  res.json(result);
});

/* ---------------- TRẠNG THÁI TÍCH HỢP ---------------- */
r.get('/integrations/status', auth, (req, res) => {
  res.json({
    email: STATUS.MAIL_ON,
    ocr: (process.env.OCR_PROVIDER && process.env.OCR_PROVIDER !== 'mock' && !!process.env.OCR_API_KEY),
    zalo: !!process.env.ZALO_ACCESS_TOKEN,
    einvoice: (process.env.EINVOICE_PROVIDER && process.env.EINVOICE_PROVIDER !== 'mock' && !!process.env.EINVOICE_API_KEY),
  });
});

export default r;
