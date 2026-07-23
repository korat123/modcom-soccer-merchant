// อ่านข้อมูล "จำนวนนักเตะที่ขายไปแล้ว" ต่อประเทศจาก Google Sheet ของทีมเพื่อน
// โดยตรงผ่าน export CSV ของ Google Visualization API (gviz) — เป็น HTTP GET
// เท่านั้น ไม่แตะโค้ด Apps Script ของทีมเพื่อนเลย (ดู CLAUDE.md §12 เรื่อง
// ข้อจำกัด read-only) แทนที่การอ่านผ่าน GOOGLE_APPS_SCRIPT_URL เดิมที่ไม่มี
// ตัวเลขที่เราต้องการ (`currentPlayers` คือขนาดทีม ไม่ใช่จำนวนที่ขายไปแล้ว)
import { COUNTRY_META } from "../data/countryMeta";

const SHEET_ID = import.meta.env.VITE_SHEET_ID || "";
const SHEET_NAME = "แยกนักเตะ"; // เฟส 1
const SHEET_NAME_2 = "แยกนักเตะ 2"; // เฟส 2 (สร้างเมื่อ 2026-07-21 โครงสร้างเดียวกับเฟส 1)

function csvUrl(tabName) {
  return SHEET_ID
    ? `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tabName)}`
    : "";
}

// ว่างถ้ายังไม่ได้ตั้งค่า VITE_SHEET_ID — ใช้เป็น guard เดียวกับที่เคยใช้
// GOOGLE_APPS_SCRIPT_URL ใน useSoccerDashboard.js/SyncModeToggle.jsx
export const SHEET_CSV_URL = csvUrl(SHEET_NAME);

// แท็บเฟส 2 — ดึงจาก VITE_SHEET_ID เดียวกัน แค่คนละชื่อแท็บ (ไม่มี env ใหม่)
export const SHEET_CSV_URL_2 = csvUrl(SHEET_NAME_2);

const SOLD_ROW_LABEL = "ซื้อนักเตะ";
const SQUAD_ROW_LABEL = "นักเตะรวม";
const ROUND_HEADER_PREFIX = "รอบที่";
const MAX_SOLD_PER_COUNTRY = 11; // ตรงกับขนาด roster เต็มของหนึ่งประเทศ

// CSV parser เล็ก ๆ รองรับฟิลด์ที่ครอบด้วย " และมี comma/ขึ้นบรรทัดใหม่ฝัง
// อยู่ข้างใน รวมถึง "" escaped-quote ภายในฟิลด์ — พอสำหรับ CSV export ของ
// gviz รูปแบบนี้เท่านั้น ไม่จำเป็นต้องพึ่ง dependency ภายนอกสำหรับเคสนี้
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += c;
    }
  }
  // ฟิลด์/แถวสุดท้าย (ไฟล์อาจไม่มี newline ปิดท้าย)
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function toNumber(cell) {
  const n = Number(String(cell ?? "").trim());
  return Number.isFinite(n) ? n : 0;
}

// แปลง CSV ของแท็บ "แยกนักเตะ" เป็นจำนวนขาย/ขนาดทีมต่อประเทศ
// คืนค่า { sold: { spain: 9, france: 0, ... }, squad: { spain: 20, ... } }
// โดย key เป็นรหัสประเทศภายในของ COUNTRY_META
export function parsePlayerSheet(csvText) {
  const rows = parseCsv(csvText);

  // หาแถว header ของ "รอบที่ 1": แถวแรกที่คอลัมน์ A ขึ้นต้นด้วย "รอบที่"
  // และมีชื่อประเทศจริง ๆ อยู่ในคอลัมน์ถัดไปอย่างน้อยหนึ่งคอลัมน์ — ใช้
  // เงื่อนไขนี้แยกจากแถว header ของรอบ 2 เป็นต้นไปที่คอลัมน์ประเทศว่างหมด
  const headerRow = rows.find(
    (r) =>
      String(r[0] || "").trim().startsWith(ROUND_HEADER_PREFIX) &&
      r.slice(1).some((cell) => String(cell || "").trim() !== "")
  );
  if (!headerRow) {
    throw new Error(
      `parsePlayerSheet: ไม่พบแถว header ที่ขึ้นต้นด้วย "${ROUND_HEADER_PREFIX}" และมีชื่อประเทศ — รูปแบบ Sheet อาจเปลี่ยนไป`
    );
  }

  // ชื่อประเทศ (lowercase) -> ตำแหน่งคอลัมน์ จับคู่กับ COUNTRY_META[code].label
  // แบบไม่สนตัวพิมพ์เล็ก/ใหญ่ — ไม่อิงตำแหน่งคอลัมน์ตายตัว เผื่อทีมเพื่อน
  // สลับลำดับคอลัมน์ในอนาคต
  const nameToColumn = {};
  headerRow.forEach((cell, i) => {
    const name = String(cell || "").trim().toLowerCase();
    if (name) nameToColumn[name] = i;
  });

  const codeToColumn = {};
  for (const [code, meta] of Object.entries(COUNTRY_META)) {
    const col = nameToColumn[meta.label.toLowerCase()];
    if (col !== undefined) codeToColumn[code] = col;
  }

  // เลือกแถวด้วย label ในคอลัมน์ A เท่านั้น ห้ามอิงเลขแถว เพราะทีมเพื่อน
  // อาจแทรก/ลบแถวได้ตลอด
  const soldRows = rows.filter((r) => String(r[0] || "").trim() === SOLD_ROW_LABEL);
  if (soldRows.length === 0) {
    throw new Error(
      `parsePlayerSheet: ไม่พบแถว "${SOLD_ROW_LABEL}" เลยแม้แต่แถวเดียว — รูปแบบ Sheet อาจเปลี่ยนไป`
    );
  }
  const squadRows = rows.filter((r) => String(r[0] || "").trim() === SQUAD_ROW_LABEL);

  // sold = ผลรวมแถว "ซื้อนักเตะ" ทุกรอบ ต่อประเทศ (ฟิลด์ว่าง/ไม่ใช่ตัวเลข
  // นับเป็น 0) — clamp ไม่ให้เกินขนาด roster เต็ม (11 ใบ) เผื่อไว้เฉย ๆ
  // แม้ user ยืนยันว่าเกินไม่ได้จริง เพื่อไม่ให้ UI พังถ้าข้อมูลผิดปกติ
  const sold = {};
  for (const code of Object.keys(COUNTRY_META)) {
    const col = codeToColumn[code];
    if (col === undefined) {
      sold[code] = 0;
      continue;
    }
    let total = 0;
    for (const r of soldRows) total += toNumber(r[col]);
    if (total > MAX_SOLD_PER_COUNTRY) {
      console.warn(
        `parsePlayerSheet: ${COUNTRY_META[code].label} ขายรวม ${total} ใบ เกิน ${MAX_SOLD_PER_COUNTRY} ใบ (ขนาด roster เต็ม) — clamp ลงเหลือ ${MAX_SOLD_PER_COUNTRY}`
      );
    }
    sold[code] = Math.min(MAX_SOLD_PER_COUNTRY, total);
  }

  // squad = ขนาดทีมล่าสุด เอาแถว "นักเตะรวม" แถวสุดท้าย (รอบล่าสุด) เท่านั้น
  const squad = {};
  const hasSquad = squadRows.length > 0;
  const lastSquadRow = squadRows[squadRows.length - 1];
  for (const code of Object.keys(COUNTRY_META)) {
    const col = codeToColumn[code];
    squad[code] = lastSquadRow && col !== undefined ? toNumber(lastSquadRow[col]) : 0;
  }

  // hasSquad บอกว่าแท็บนี้มีแถว "นักเตะรวม" จริงไหม — ใช้ตอนรวมสองเฟสเพื่อรู้ว่า
  // squad ของเฟส 2 เชื่อถือได้หรือยัง (แท็บเฟส 2 ที่ยังว่างจะไม่มีแถวนี้)
  return { sold, squad, hasSquad };
}

// รวมยอดของเฟส 1 + เฟส 2 ให้ "นับต่อเนื่องจนจบกิจกรรม" (user ยืนยัน 2026-07-22)
//   sold[code]  = min(11, ขายเฟส 1 + ขายเฟส 2)  — clamp ที่ 11 เพราะ roster มีจริง
//                 แค่ 11 ใบ/ประเทศ ราคาไต่ได้สูงสุดตอนขายครบ ยอดรวมสองเฟสแค่ถึงเร็วขึ้น
//   squad[code] = ขนาดทีมล่าสุดของเฟส 2 ถ้าแท็บเฟส 2 มีข้อมูลแล้ว ไม่งั้น fallback เฟส 1
//                 (เฟส 2 "นักเตะรวม" ยกยอดต่อจากเฟส 1 อยู่แล้ว = ค่าต่อเนื่องล่าสุด)
//
// csv2 เป็น null/พังได้ (แท็บเฟส 2 ยังไม่ถูกสร้าง หรือ fetch ล้มเหลว) → ถือว่าเฟส 2
// ขาย 0 ทุกประเทศ ไม่ทำให้ sync ทั้งระบบล่ม (degrade เหลือเฟส-1-อย่างเดียว)
export function combinePlayerSheets(csv1, csv2OrNull) {
  const p1 = parsePlayerSheet(csv1); // เฟส 1 เป็น source หลัก ถ้าพังก็ควร throw ให้ผู้เรียกจับ

  let p2 = null;
  if (csv2OrNull != null && String(csv2OrNull).trim() !== "") {
    try {
      p2 = parsePlayerSheet(csv2OrNull);
    } catch (err) {
      console.warn(
        "combinePlayerSheets: อ่านแท็บเฟส 2 ไม่สำเร็จ — ใช้เฉพาะเฟส 1 ไปก่อน:",
        err?.message || err
      );
      p2 = null;
    }
  }

  const sold = {};
  const squad = {};
  for (const code of Object.keys(COUNTRY_META)) {
    const s1 = p1.sold[code] || 0;
    const s2 = p2 ? p2.sold[code] || 0 : 0;
    sold[code] = Math.min(MAX_SOLD_PER_COUNTRY, s1 + s2);
    squad[code] = p2 && p2.hasSquad ? p2.squad[code] : p1.squad[code];
  }

  return { sold, squad };
}
