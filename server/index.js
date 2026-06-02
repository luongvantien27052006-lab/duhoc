import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import path from 'path';
import api from './routes/api.js';
import files from './routes/files.js';

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use('/api', api);
app.use('/api', files);
app.use(express.static(path.join(__dirname, '..', 'public')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('\n╔═══════════════════════════════════════════════╗');
  console.log('║  Hệ thống Quản lý Du học Hàn Quốc đang chạy   ║');
  console.log('╚═══════════════════════════════════════════════╝');
  console.log(`\n  👉 Mở trình duyệt: http://localhost:${PORT}\n`);
});
export default app;