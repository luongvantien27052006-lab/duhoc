import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { q } from '../db.js';
import { auth, allow } from '../auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, Date.now() + '-' + Math.round(Math.random() * 1e6) + ext);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB
});

const r = Router();

// Sửa tên file gốc về UTF-8 (multer đọc latin1)
const fixName = (n) => {
  try { return Buffer.from(n, 'latin1').toString('utf8'); } catch { return n; }
};

// Danh sách file theo nhóm (ketoan / hoso / chung) hoặc theo học sinh
r.get('/files', auth, async (req, res) => {
  const { category, student_id } = req.query;
  let sql = `SELECT f.*, u.full_name AS uploader FROM files f LEFT JOIN users u ON u.id=f.uploaded_by WHERE 1=1`;
  const params = [];
  if (category) { params.push(category); sql += ` AND f.category=$${params.length}`; }
  if (student_id) { params.push(student_id); sql += ` AND f.student_id=$${params.length}`; }
  sql += ' ORDER BY f.id DESC';
  res.json((await q(sql, params)).rows);
});

// Upload (kế toán + hồ sơ + admin)
r.post('/files', auth, allow('ketoan', 'hoso', 'admin'), upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Chưa chọn file' });
  const category = req.body.category || 'chung';
  const studentId = req.body.student_id ? Number(req.body.student_id) : null;
  const row = (await q(
    `INSERT INTO files(category,student_id,original_name,stored_name,mime,size_bytes,uploaded_by)
     VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [category, studentId, fixName(req.file.originalname), req.file.filename, req.file.mimetype, req.file.size, req.user.id]
  )).rows[0];
  res.json(row);
});

// Tải về / xem
r.get('/files/:id/download', auth, async (req, res) => {
  const f = (await q('SELECT * FROM files WHERE id=$1', [req.params.id])).rows[0];
  if (!f) return res.status(404).json({ error: 'Không tìm thấy file' });
  const fp = path.join(UPLOAD_DIR, f.stored_name);
  if (!fs.existsSync(fp)) return res.status(404).json({ error: 'File đã bị xóa khỏi ổ đĩa' });
  res.download(fp, f.original_name);
});

// Xóa
r.delete('/files/:id', auth, allow('ketoan', 'hoso', 'admin'), async (req, res) => {
  const f = (await q('SELECT * FROM files WHERE id=$1', [req.params.id])).rows[0];
  if (!f) return res.status(404).json({ error: 'Không tìm thấy' });
  const fp = path.join(UPLOAD_DIR, f.stored_name);
  if (fs.existsSync(fp)) fs.unlinkSync(fp);
  await q('DELETE FROM files WHERE id=$1', [req.params.id]);
  res.json({ ok: true });
});

export default r;
