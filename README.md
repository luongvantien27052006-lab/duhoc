# Hệ thống Quản lý Du học Hàn Quốc

Web full-stack hoàn chỉnh: **Node.js + Express + PostgreSQL + đăng nhập (JWT)**.
Đủ 5 vai trò: Sale, Quản lý (Admin), Kế toán, Giáo viên, Hồ sơ. Giao diện tiếng Việt, nền tối.

---

## ⚠️ ĐỌC TRƯỚC

Web này cần **cài 2 phần mềm** trên máy bạn: **Node.js** và **PostgreSQL**.
Làm theo đúng thứ tự bên dưới, từng bước một. Mất khoảng 15–20 phút lần đầu.

---

## BƯỚC 1 — Cài Node.js

1. Vào trang **https://nodejs.org**
2. Tải bản **LTS** (nút màu xanh bên trái), cài như phần mềm bình thường (bấm Next liên tục).
3. Mở **Terminal** (máy Mac) hoặc **Command Prompt / PowerShell** (máy Windows), gõ:
   ```
   node -v
   ```
   Nếu hiện ra số phiên bản (ví dụ `v20.x.x`) là thành công.

---

## BƯỚC 2 — Cài PostgreSQL

1. Vào **https://www.postgresql.org/download/** → chọn hệ điều hành của bạn → tải bộ cài.
2. Cài đặt. Trong lúc cài nó sẽ hỏi **mật khẩu cho user `postgres`** — **HÃY NHỚ mật khẩu này** (ví dụ đặt là `postgres`).
3. Cài xong, mở phần mềm **pgAdmin** (đi kèm PostgreSQL) HOẶC dùng dòng lệnh để tạo 1 database tên `duhoc`:

   **Cách dễ nhất (pgAdmin):**
   - Mở pgAdmin → nhập mật khẩu vừa đặt.
   - Bên trái: chuột phải vào **Databases** → **Create** → **Database…**
   - Đặt tên: `duhoc` → bấm **Save**.

   **Hoặc bằng dòng lệnh:**
   ```
   psql -U postgres -c "CREATE DATABASE duhoc;"
   ```

---

## BƯỚC 3 — Cấu hình dự án

1. Giải nén thư mục dự án này, mở Terminal/Command Prompt **ngay trong thư mục đó**.
   (Mẹo: trên Windows, mở thư mục rồi gõ `cmd` vào thanh địa chỉ; trên Mac kéo thư mục vào Terminal.)

2. Tạo file cấu hình: sao chép `.env.example` thành `.env`
   - **Windows:** `copy .env.example .env`
   - **Mac/Linux:** `cp .env.example .env`

3. Mở file `.env` bằng Notepad, sửa dòng `PGPASSWORD=` thành **đúng mật khẩu postgres** bạn đặt ở Bước 2. Lưu lại.

---

## BƯỚC 4 — Cài thư viện & tạo dữ liệu

Trong Terminal (vẫn ở thư mục dự án), chạy lần lượt:

```
npm install
```
(Chờ tải xong các thư viện.)

```
npm run init-db
```
Lệnh này tạo bảng + dữ liệu mẫu. Nếu thành công sẽ hiện danh sách tài khoản đăng nhập.

> Nếu báo lỗi kết nối: kiểm tra lại PostgreSQL đã chạy chưa, mật khẩu trong `.env` đúng chưa, database `duhoc` đã tạo chưa.

---

## BƯỚC 5 — Chạy web

```
npm start
```

Mở trình duyệt vào: **http://localhost:3000**

---

## Tài khoản đăng nhập (mật khẩu đều là `123456`)

| Tài khoản | Vai trò        | Làm được gì                                              |
|-----------|----------------|----------------------------------------------------------|
| `admin`   | Quản lý chung  | Dashboard tổng, duyệt đặc cách, quản lý nhân sự           |
| `sale`    | Sale / Tư vấn  | Thêm/sửa hồ sơ HS mình quản lý, theo dõi đóng tiền, hoa hồng |
| `ketoan`  | Kế toán        | Tạo invoice, xác nhận thu (HĐĐT), nhắc nợ, dự thu/chi, lương |
| `gv`      | Giáo viên      | Điểm danh, chấm điểm, kỷ luật, đánh giá cuối tuần         |
| `hoso`    | Hồ sơ          | Check-list giấy tờ, cập nhật tiến độ Visa, thẩm định tài chính |

---

## Tính năng đã có

- **Đăng nhập thật** (mã hóa mật khẩu bcrypt + token JWT), phân quyền theo vai trò.
- **Phân quyền dữ liệu:** Sale chỉ thấy & sửa học sinh mình quản lý, và chỉ sửa được **trước khi chốt HĐ**.
- **Quy trình duyệt:** Kế toán xin chậm đóng → Admin duyệt/từ chối → cập nhật trạng thái.
- **Timeline hồ sơ:** tự tính ngày có kết quả Visa = ngày nộp lãnh sự + 30 ngày.
- **Thẩm định tài chính:** nhập thu nhập → tự tính chỉ số rủi ro R (Thấp/TB/Cao).
- **Gửi email thật** khi: tạo hồ sơ (hợp đồng), xác nhận thu (biên nhận + số HĐĐT), nhắc nợ, đánh giá cuối tuần của giáo viên.
- **Quản lý file đầy đủ:** tải lên + xem danh sách + tải về + xóa — ở mục Kế toán (Excel dự thu/chi, chứng từ) và Hồ sơ (giấy tờ scan theo từng học sinh).
- **OCR CCCD:** nút quét ảnh tự điền form (mô phỏng, bật thật khi có API key).
- **Chuông thông báo** có đếm số tin chưa đọc trên thanh tiêu đề.
- Dữ liệu lưu vĩnh viễn trong PostgreSQL (thêm/sửa/xóa thật).

---

## BẬT EMAIL THẬT (Gmail) — làm được trong 5 phút

Hệ thống đã viết sẵn gửi email thật. Nếu để trống cấu hình, nó chạy **chế độ mô phỏng** (ghi log, không gửi) — app vẫn hoạt động bình thường.

Để gửi thật bằng Gmail:
1. Bật **xác minh 2 bước** cho tài khoản Gmail của bạn.
2. Vào **https://myaccount.google.com/apppasswords** → tạo một **App Password** (16 ký tự).
3. Mở file `.env`, điền:
   ```
   MAIL_USER=tendangnhap@gmail.com
   MAIL_PASS=mat_khau_ung_dung_16_ky_tu
   ```
4. Lưu lại, chạy lại `npm start`. Khi khởi động sẽ báo `✉️ Email: BẬT`.

> Lưu ý: các học sinh mẫu dùng email `@example.com` (không có thật) nên email gửi tới đó sẽ báo lỗi. Hãy sửa email học sinh thành email thật của bạn để thử, hoặc tạo hồ sơ mới với email của bạn.

---

## CÁC TÍCH HỢP CÒN LẠI (đã để sẵn chỗ điền key)

Đây là các dịch vụ trả phí của bên thứ ba — bạn tự đăng ký, lấy khóa (API key) rồi điền vào `.env`.
Khi chưa có key, hệ thống chạy ở chế độ mô phỏng (không lỗi).

| Tính năng | Nhà cung cấp gợi ý | Biến trong `.env` |
|-----------|--------------------|--------------------|
| OCR quét CCCD | FPT.AI, VNPT eKYC, Google Vision | `OCR_PROVIDER`, `OCR_API_KEY` |
| Gửi tin Zalo (ZNS) | Zalo Official Account + ZNS | `ZALO_ACCESS_TOKEN`, `ZALO_TEMPLATE_ID` |
| Hóa đơn điện tử | Viettel, VNPT, MISA meInvoice | `EINVOICE_PROVIDER`, `EINVOICE_API_URL`, `EINVOICE_API_KEY` |

Chỗ gọi API thật đã được viết sẵn (đang comment) trong `server/integrations.js`.
Khi có key, bỏ comment đoạn tương ứng và điền đúng định dạng của nhà cung cấp.

---

## Cấu trúc thư mục

```
duhoc/
├─ server/
│  ├─ index.js          # khởi động web
│  ├─ db.js             # kết nối PostgreSQL
│  ├─ auth.js           # đăng nhập & phân quyền
│  ├─ integrations.js   # email (thật) + OCR/Zalo/HĐĐT (chỗ điền key)
│  ├─ initdb.js         # tạo bảng + dữ liệu mẫu
│  └─ routes/
│     ├─ api.js         # API chính
│     └─ files.js       # upload/tải/xóa file
├─ public/              # giao diện (HTML/CSS/JS)
├─ uploads/             # file tải lên (tự tạo)
├─ .env.example         # mẫu cấu hình
└─ package.json
```

## Lưu ý cho production thật
- Đổi `JWT_SECRET` trong `.env` thành chuỗi ngẫu nhiên dài.
- Đổi hết mật khẩu mặc định `123456`.
- Đăng ký dịch vụ thật cho OCR/Zalo/HĐĐT rồi điền key (xem bảng trên).
