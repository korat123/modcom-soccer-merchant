// URL ของ Google Apps Script Web App (ระบบ "หลังบ้านเศรษฐี" ของทีมเพื่อน)
// ต้องตั้งค่าผ่าน env variable เท่านั้น — ห้าม hardcode URL จริงในโค้ด
// เพราะ repo นี้เป็น public ใส่ค่าจริงไว้ใน .env.local (gitignored) เท่านั้น
// ดู .env.example สำหรับรูปแบบที่ต้องตั้งค่า
//
// หมายเหตุ (2026-07-19): ตัวแปรนี้ไม่ได้ถูกใช้งานแล้วในโค้ดตอนนี้ — โหมด
// sync เปลี่ยนไปอ่าน Sheet CSV โดยตรงแทน (ดู `src/lib/sheetSource.js`,
// `SHEET_CSV_URL`) เพราะ payload ของ endpoint นี้ไม่มีตัวเลข "จำนวนขายไป
// แล้ว" ที่ต้องใช้จริง เก็บ export นี้ไว้เฉย ๆ เผื่อกลับมาใช้ในอนาคต
// (เช่นตอนรวมระบบเข้ากับเว็บของทีมเพื่อน — ดู CLAUDE.md §12)
export const GOOGLE_APPS_SCRIPT_URL = import.meta.env.VITE_GOOGLE_APPS_SCRIPT_URL || "";
