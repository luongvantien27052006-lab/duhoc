import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
dotenv.config();

/* ============ EMAIL (THẬT qua Gmail) ============ */
let transporter = null;
const MAIL_ON = !!(process.env.MAIL_USER && process.env.MAIL_PASS);

if (MAIL_ON) {
  transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASS },
  });
  console.log('✉️  Email: BẬT (gửi thật qua', process.env.MAIL_USER + ')');
} else {
  console.log('✉️  Email: MÔ PHỎNG (chưa cấu hình MAIL_USER/MAIL_PASS trong .env)');
}

export async function sendEmail({ to, subject, html }) {
  if (!to) return { sent: false, reason: 'Thiếu địa chỉ email người nhận' };
  if (!MAIL_ON) {
    console.log(`[EMAIL MÔ PHỎNG] → ${to} | ${subject}`);
    return { sent: false, simulated: true, reason: 'Chưa cấu hình email — đã ghi log' };
  }
  try {
    const info = await transporter.sendMail({
      from: `"${process.env.MAIL_FROM || 'Du học Hàn Quốc'}" <${process.env.MAIL_USER}>`,
      to, subject, html,
    });
    return { sent: true, id: info.messageId };
  } catch (e) {
    return { sent: false, error: e.message };
  }
}

/* ============ OCR CCCD (để sẵn chỗ điền) ============ */
export async function ocrCccd(/* imageBase64 */) {
  const provider = process.env.OCR_PROVIDER || 'mock';
  if (provider === 'mock' || !process.env.OCR_API_KEY) {
    // Chế độ mô phỏng: trả về dữ liệu mẫu để form tự điền
    return {
      simulated: true,
      data: { name: '', dob: '', id_number: '', hometown: '' },
      note: 'OCR đang ở chế độ mô phỏng. Điền OCR_API_KEY trong .env để bật thật.',
    };
    // === KHI CÓ KEY THẬT (ví dụ FPT.AI) ===
    // const res = await fetch('https://api.fpt.ai/vision/idr/vnm', {
    //   method:'POST', headers:{'api-key':process.env.OCR_API_KEY},
    //   body: form with image });
    // return { simulated:false, data: parse(res) };
  }
}

/* ============ ZALO ZNS (để sẵn chỗ điền) ============ */
export async function sendZalo({ phone, message }) {
  if (!process.env.ZALO_ACCESS_TOKEN) {
    console.log(`[ZALO MÔ PHỎNG] → ${phone}: ${message}`);
    return { sent: false, simulated: true };
  }
  // === KHI CÓ TOKEN THẬT ===
  // const res = await fetch('https://business.openapi.zalo.me/message/template', {...});
  // return { sent:true };
  return { sent: false, simulated: true };
}

/* ============ HÓA ĐƠN ĐIỆN TỬ (để sẵn chỗ điền) ============ */
export async function issueEInvoice({ studentName, amount, installment }) {
  const provider = process.env.EINVOICE_PROVIDER || 'mock';
  const number = 'HĐĐT-' + Date.now();
  if (provider === 'mock' || !process.env.EINVOICE_API_KEY) {
    return { issued: true, simulated: true, number,
      note: 'HĐĐT mô phỏng. Tích hợp Viettel/VNPT/MISA khi có hợp đồng.' };
  }
  // === KHI CÓ API THẬT ===
  // const res = await fetch(process.env.EINVOICE_API_URL, {...});
  // return { issued:true, simulated:false, number: res.invoiceNo };
  return { issued: true, simulated: true, number };
}

export const STATUS = { MAIL_ON };
