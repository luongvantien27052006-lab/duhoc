import jwt from 'jsonwebtoken';
const SECRET = process.env.JWT_SECRET || 'dev_secret';

export const sign = (user) =>
  jwt.sign({ id: user.id, role: user.role, name: user.full_name }, SECRET, { expiresIn: '12h' });

export function auth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Chưa đăng nhập' });
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Phiên đăng nhập hết hạn' });
  }
}

// Chỉ cho phép một số vai trò nhất định
export const allow = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role))
    return res.status(403).json({ error: 'Không có quyền truy cập chức năng này' });
  next();
};
