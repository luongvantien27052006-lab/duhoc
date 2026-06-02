import bcrypt from 'bcryptjs';
import { pool, q } from './db.js';

const SCHEMA = `
DROP TABLE IF EXISTS notifications, payments, applications, attendance, grades, files, students, users CASCADE;

CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL,           -- admin | sale | ketoan | gv | hoso
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE students (
  id SERIAL PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  dob DATE,
  phone TEXT,
  email TEXT,
  parent_email TEXT,
  zalo TEXT,
  hometown TEXT,
  gpa NUMERIC(4,2),
  prior_status TEXT,            -- quân nhân xuất ngũ / tốt nghiệp THPT / đã đi làm...
  parent_name TEXT,
  parent_phone TEXT,
  program TEXT,                 -- D4-1 TOP1 / D2-6 ...
  class_name TEXT,
  sale_id INTEGER REFERENCES users(id),
  consult_status TEXT DEFAULT 'Đang tư vấn',
  risk TEXT DEFAULT 'Chưa đánh giá',
  parent_job TEXT,
  parent_income BIGINT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE applications (
  id SERIAL PRIMARY KEY,
  student_id INTEGER REFERENCES students(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'Đang xử lý',
  -- Đang xử lý | Đã PV trường | Đã nộp lãnh sự | Đã PV lãnh sự | Đã có kết quả Visa
  docs JSONB DEFAULT '{}'::jsonb,         -- {"Học bạ": true, ...}
  enroll_date DATE,
  submit_school_date DATE,
  interview_school_date DATE,
  submit_consulate_date DATE,
  visa_result_date DATE,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE payments (
  id SERIAL PRIMARY KEY,
  student_id INTEGER REFERENCES students(id) ON DELETE CASCADE,
  installment TEXT,             -- Đợt 1 / Đợt 2 ...
  amount BIGINT,
  due_date DATE,
  status TEXT DEFAULT 'Chưa đóng',   -- Chưa đóng | Đã đóng | Xin chậm | Chờ duyệt
  approved BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE attendance (
  id SERIAL PRIMARY KEY,
  student_id INTEGER REFERENCES students(id) ON DELETE CASCADE,
  date DATE DEFAULT CURRENT_DATE,
  present BOOLEAN DEFAULT TRUE,
  note TEXT,
  recorded_by INTEGER REFERENCES users(id)
);

CREATE TABLE grades (
  id SERIAL PRIMARY KEY,
  student_id INTEGER REFERENCES students(id) ON DELETE CASCADE,
  test_score NUMERIC(5,2),
  mock_interview NUMERIC(5,2),
  discipline TEXT,
  comment TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE notifications (
  id SERIAL PRIMARY KEY,
  to_role TEXT,
  message TEXT,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE files (
  id SERIAL PRIMARY KEY,
  category TEXT NOT NULL,        -- ketoan | hoso | chung
  student_id INTEGER REFERENCES students(id) ON DELETE CASCADE,
  original_name TEXT NOT NULL,
  stored_name TEXT NOT NULL,
  mime TEXT,
  size_bytes BIGINT,
  uploaded_by INTEGER REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);
`;

async function seed() {
  console.log('→ Tạo bảng...');
  await q(SCHEMA);

  console.log('→ Tạo tài khoản người dùng...');
  const pw = (p) => bcrypt.hashSync(p, 10);
  const users = [
    ['admin', '123456', 'Giám đốc Lê An', 'admin'],
    ['sale', '123456', 'Trần Thu Hà', 'sale'],
    ['sale2', '123456', 'Vũ Quốc Khánh', 'sale'],
    ['ketoan', '123456', 'Ngô Bích Vân', 'ketoan'],
    ['gv', '123456', 'Thầy Park', 'gv'],
    ['hoso', '123456', 'Mai Tuấn', 'hoso'],
  ];
  const ids = {};
  for (const [u, p, n, r] of users) {
    const res = await q(
      'INSERT INTO users(username,password_hash,full_name,role) VALUES($1,$2,$3,$4) RETURNING id',
      [u, pw(p), n, r]
    );
    ids[u] = res.rows[0].id;
  }

  console.log('→ Tạo học sinh mẫu...');
  // [code, name, dob, phone, email, hometown, gpa, prior, parent, parent_phone, parent_email, program, class, sale, consult, risk]
  const students = [
    ['HS001','Nguyễn Văn An','2004-03-12','0901234567','an.nv@example.com','Hà Nội',8.2,'Tốt nghiệp THPT','Nguyễn Văn Bình','0905001001','binh.nv@example.com','D4-1 TOP1','KR-Sơ cấp 1','sale','Chốt HĐ','Thấp'],
    ['HS002','Lê Thị Bích','2003-07-05','0912345678','bich.lt@example.com','Hải Phòng',7.5,'Đã đi làm','Lê Văn Cường','0905001002','cuong.lv@example.com','D2-6','KR-Sơ cấp 2','sale','Đang tư vấn','Trung bình'],
    ['HS003','Phạm Minh Đức','2002-11-20','0987654321','duc.pm@example.com','Đà Nẵng',6.9,'Quân nhân xuất ngũ','Phạm Thị Hoa','0905001003','hoa.pt@example.com','D2-1 E-Visa','KR-Trung cấp','sale2','Chốt HĐ','Cao'],
    ['HS004','Hoàng Thu Trang','2005-01-30','0909988776','trang.ht@example.com','Nghệ An',8.8,'Tốt nghiệp THPT','Hoàng Văn Nam','0905001004','nam.hv@example.com','D4-1 TOP3','KR-Sơ cấp 1','sale2','Chốt HĐ','Thấp'],
    ['HS005','Đỗ Quang Huy','2003-09-09','0933221144','huy.dq@example.com','Cần Thơ',7.1,'Đã đi làm','Đỗ Văn Sơn','0905001005','son.dv@example.com','D2-2','KR-Sơ cấp 2','sale','Hẹn gặp','Trung bình'],
    ['HS006','Bùi Khánh Linh','2004-05-22','0944556677','linh.bk@example.com','Quảng Ninh',8.0,'Tốt nghiệp THPT','Bùi Văn Hùng','0905001006','hung.bv@example.com','D2-3','KR-Sơ cấp 1','sale','Chốt HĐ','Thấp'],
  ];
  const stuIds = [];
  for (const s of students) {
    const res = await q(
      `INSERT INTO students(code,name,dob,phone,email,hometown,gpa,prior_status,parent_name,parent_phone,parent_email,program,class_name,sale_id,consult_status,risk)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING id`,
      [s[0],s[1],s[2],s[3],s[4],s[5],s[6],s[7],s[8],s[9],s[10],s[11],s[12],ids[s[13]],s[14],s[15]]
    );
    stuIds.push(res.rows[0].id);
  }

  console.log('→ Tạo hồ sơ + thanh toán...');
  const appStatus = ['Đã PV trường','Đang xử lý','Đã nộp lãnh sự','Đã có kết quả Visa','Đã PV lãnh sự','Đã PV trường'];
  const docsList = ['Học bạ','Bằng tốt nghiệp','Bảng điểm','Giấy khai sinh','CT07','CCCD bố mẹ','Hộ chiếu','CM thu nhập'];
  for (let i = 0; i < stuIds.length; i++) {
    const docs = {};
    docsList.forEach((d, j) => docs[d] = j % 2 === 0);
    await q(
      `INSERT INTO applications(student_id,status,docs,enroll_date) VALUES($1,$2,$3,$4)`,
      [stuIds[i], appStatus[i], JSON.stringify(docs), '2026-06-01']
    );
    const paid = i % 2 === 0;
    await q(
      `INSERT INTO payments(student_id,installment,amount,due_date,status,approved) VALUES($1,'Đợt 1',35000000,'2026-06-15',$2,$3)`,
      [stuIds[i], paid ? 'Đã đóng' : 'Chưa đóng', paid]
    );
  }

  await q(`INSERT INTO notifications(to_role,message) VALUES
    ('admin','Có 2 yêu cầu xin chậm/chia đợt đóng tiền đang chờ duyệt'),
    ('sale','Học sinh Lê Thị Bích chưa đóng học phí đợt 1'),
    ('hoso','7 hồ sơ sắp đến hạn nộp trong 5 ngày')`);

  console.log('\n✅ XONG! Dữ liệu mẫu đã sẵn sàng.');
  console.log('\n   Tài khoản đăng nhập (mật khẩu đều là 123456):');
  console.log('   ┌──────────┬─────────────────────┐');
  console.log('   │ admin    │ Quản lý chung       │');
  console.log('   │ sale     │ Sale / Tư vấn       │');
  console.log('   │ ketoan   │ Kế toán             │');
  console.log('   │ gv       │ Giáo viên           │');
  console.log('   │ hoso     │ Hồ sơ               │');
  console.log('   └──────────┴─────────────────────┘');
  await pool.end();
}

seed().catch((e) => {
  console.error('❌ Lỗi khởi tạo DB:', e.message);
  console.error('   Kiểm tra lại: PostgreSQL đã chạy chưa? Thông tin trong .env đúng chưa? Database "duhoc" đã tạo chưa?');
  process.exit(1);
});
