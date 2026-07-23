import { describe, it, expect, vi } from "vitest";
import { parsePlayerSheet, combinePlayerSheets } from "./sheetSource";

// Trimmed but REAL fixture, fetched live from the "แยกนักเตะ" tab on
// 2026-07-19 via:
//   https://docs.google.com/spreadsheets/d/<VITE_SHEET_ID>/gviz/tq?tqx=out:csv&sheet=แยกนักเตะ
// Kept to the first 3 of 15 real rounds (round headers 2/3 have empty
// country cells, exactly like the real sheet) — trimming to 3 rounds does
// not change the expected sums since rounds 2+ contribute 0 for every
// country in the live data (Spain's 9 sold cards were all bought in round 1).
const REAL_FIXTURE = [
  '"รอบที่ 1","Spain","France","England","Germany","Portugal","Argentina","Brazil","Japan","USA","Norway","","",""',
  '"จำนวนนักเตะที่ซื้อไปแล้ว","0","0","0","0","0","0","0","0","0","0","","",""',
  '"ซื้อนักเตะ","9","0","0","0","0","0","0","0","0","0","","",""',
  '"ได้นักเตะ","0","0","0","0","0","0","0","0","0","0","","",""',
  '"เสียนักเตะ","0","0","0","0","0","0","0","0","0","0","","",""',
  '"นักเตะรวม","20","11","11","11","11","11","11","11","11","11","","",""',
  '"เสียตัง","9000","0","0","0","0","0","0","0","0","0","","",""',
  '"รอบที่ 2","","","","","","","","","","","","",""',
  '"จำนวนนักเตะที่ซื้อไปแล้ว","9","0","0","0","0","0","0","0","0","0","","",""',
  '"ซื้อนักเตะ","0","0","0","0","0","0","0","0","0","0","","",""',
  '"ได้นักเตะ","0","0","0","0","0","0","0","0","0","0","","",""',
  '"เสียนักเตะ","0","0","0","0","0","0","0","0","0","0","","",""',
  '"นักเตะรวม","20","11","11","11","11","11","11","11","11","11","","",""',
  '"เสียตัง","0","0","0","0","0","0","0","0","0","0","","",""',
  '"รอบที่ 3","","","","","","","","","","","","",""',
  '"จำนวนนักเตะที่ซื้อไปแล้ว","9","0","0","0","0","0","0","0","0","0","","",""',
  '"ซื้อนักเตะ","0","0","0","0","0","0","0","0","0","0","","",""',
  '"ได้นักเตะ","0","0","0","0","0","0","0","0","0","0","","",""',
  '"เสียนักเตะ","0","0","0","0","0","0","0","0","0","0","","",""',
  '"นักเตะรวม","20","11","11","11","11","11","11","11","11","11","","",""',
  '"เสียตัง","0","0","0","0","0","0","0","0","0","0","","",""',
].join("\n");

describe("parsePlayerSheet — real fixture", () => {
  it("sums ซื้อนักเตะ per country: Spain 9, everyone else 0", () => {
    const { sold } = parsePlayerSheet(REAL_FIXTURE);
    expect(sold.spain).toBe(9);
    expect(sold.france).toBe(0);
    expect(sold.england).toBe(0);
    expect(sold.germany).toBe(0);
    expect(sold.portugal).toBe(0);
    expect(sold.argentina).toBe(0);
    expect(sold.brazil).toBe(0);
    expect(sold.japan).toBe(0);
    expect(sold.usa).toBe(0);
    expect(sold.norway).toBe(0);
  });

  it("takes squad size from the LAST นักเตะรวม row: Spain 20, everyone else 11", () => {
    const { squad } = parsePlayerSheet(REAL_FIXTURE);
    expect(squad.spain).toBe(20);
    expect(squad.france).toBe(11);
    expect(squad.norway).toBe(11);
  });

  it("round 2/3 header rows having empty country cells doesn't break column mapping", () => {
    // If column mapping broke on round 2/3's blank header row, spain's
    // round-1 column index (built from round 1's header only) would be
    // wrong for every row after it. It isn't — sums above are exact.
    const { sold } = parsePlayerSheet(REAL_FIXTURE);
    expect(sold.spain).toBe(9);
  });
});

describe("parsePlayerSheet — column order independence", () => {
  it("maps correctly by country NAME even when columns are shuffled into a different order", () => {
    // Norway, Spain, France... instead of the usual Spain-first order.
    const shuffled = [
      '"รอบที่ 1","Norway","Spain","France","England","Germany","Portugal","Argentina","Brazil","Japan","USA"',
      '"จำนวนนักเตะที่ซื้อไปแล้ว","0","0","0","0","0","0","0","0","0","0"',
      '"ซื้อนักเตะ","3","5","0","0","0","0","0","0","0","0"',
      '"ได้นักเตะ","0","0","0","0","0","0","0","0","0","0"',
      '"เสียนักเตะ","0","0","0","0","0","0","0","0","0","0"',
      '"นักเตะรวม","11","15","11","11","11","11","11","11","11","11"',
      '"เสียตัง","600","1000","0","0","0","0","0","0","0","0"',
    ].join("\n");

    const { sold, squad } = parsePlayerSheet(shuffled);
    expect(sold.norway).toBe(3);
    expect(sold.spain).toBe(5);
    expect(sold.france).toBe(0);
    expect(squad.norway).toBe(11);
    expect(squad.spain).toBe(15);
  });

  it("case-insensitive header match against COUNTRY_META labels", () => {
    const csv = [
      '"รอบที่ 1","SPAIN","france"',
      '"ซื้อนักเตะ","2","1"',
      '"นักเตะรวม","11","11"',
    ].join("\n");

    const { sold } = parsePlayerSheet(csv);
    expect(sold.spain).toBe(2);
    expect(sold.france).toBe(1);
  });
});

describe("parsePlayerSheet — summing across multiple non-zero rounds", () => {
  it("adds ซื้อนักเตะ across every round, not just the first", () => {
    const csv = [
      '"รอบที่ 1","Spain","France"',
      '"ซื้อนักเตะ","1","0"',
      '"นักเตะรวม","11","11"',
      '"รอบที่ 2","",""',
      '"ซื้อนักเตะ","2","1"',
      '"นักเตะรวม","11","11"',
      '"รอบที่ 3","",""',
      '"ซื้อนักเตะ","1","1"',
      '"นักเตะรวม","11","11"',
    ].join("\n");

    const { sold } = parsePlayerSheet(csv);
    expect(sold.spain).toBe(1 + 2 + 1);
    expect(sold.france).toBe(0 + 1 + 1);
  });
});

describe("parsePlayerSheet — blank / non-numeric cells", () => {
  it("treats blank and non-numeric ซื้อนักเตะ cells as 0", () => {
    const csv = [
      '"รอบที่ 1","Spain","France"',
      '"ซื้อนักเตะ","","abc"',
      '"นักเตะรวม","11","11"',
    ].join("\n");

    const { sold } = parsePlayerSheet(csv);
    expect(sold.spain).toBe(0);
    expect(sold.france).toBe(0);
  });
});

describe("parsePlayerSheet — malformed sheet shape", () => {
  it("throws when no header row starting with รอบที่ can be found", () => {
    const csv = ['"ซื้อนักเตะ","1","0"', '"นักเตะรวม","11","11"'].join("\n");
    expect(() => parsePlayerSheet(csv)).toThrow();
  });

  it("throws when the round header row has no country names in it", () => {
    const csv = ['"รอบที่ 1","","",""', '"ซื้อนักเตะ","1","0","0"'].join("\n");
    expect(() => parsePlayerSheet(csv)).toThrow();
  });

  it("throws when no ซื้อนักเตะ row exists at all", () => {
    const csv = ['"รอบที่ 1","Spain","France"', '"นักเตะรวม","11","11"'].join("\n");
    expect(() => parsePlayerSheet(csv)).toThrow();
  });
});

describe("parsePlayerSheet — clamping", () => {
  it("clamps a country's sold total to 11 and warns", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const csv = [
      '"รอบที่ 1","Spain","France"',
      '"ซื้อนักเตะ","9","0"',
      '"นักเตะรวม","11","11"',
      '"รอบที่ 2","",""',
      '"ซื้อนักเตะ","8","0"',
      '"นักเตะรวม","11","11"',
    ].join("\n");

    const { sold } = parsePlayerSheet(csv);
    expect(sold.spain).toBe(11); // 9 + 8 = 17, clamped to 11
    expect(sold.france).toBe(0);
    expect(warnSpy).toHaveBeenCalled();

    warnSpy.mockRestore();
  });
});

// สร้าง CSV แท็บ "แยกนักเตะ" หนึ่งรอบจากยอดขาย/ขนาดทีมต่อประเทศ (Spain, France)
function makeSheet(soldSpain, soldFrance, squadSpain, squadFrance) {
  return [
    '"รอบที่ 1","Spain","France"',
    `"ซื้อนักเตะ","${soldSpain}","${soldFrance}"`,
    `"นักเตะรวม","${squadSpain}","${squadFrance}"`,
  ].join("\n");
}

describe("combinePlayerSheets — นับเฟส 1 + เฟส 2 ต่อเนื่อง", () => {
  it("บวกยอดขายสองเฟสต่อประเทศ", () => {
    const p1 = makeSheet(3, 1, 14, 12);
    const p2 = makeSheet(2, 0, 16, 12);
    const { sold } = combinePlayerSheets(p1, p2);
    expect(sold.spain).toBe(5); // 3 + 2
    expect(sold.france).toBe(1); // 1 + 0
    expect(sold.norway).toBe(0); // ไม่มีในทั้งสองแท็บ
  });

  it("clamp ยอดรวมสองเฟสไม่ให้เกิน 11", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const p1 = makeSheet(8, 0, 11, 11);
    const p2 = makeSheet(7, 0, 11, 11);
    const { sold } = combinePlayerSheets(p1, p2);
    expect(sold.spain).toBe(11); // 8 + 7 = 15 → clamp 11
    warnSpy.mockRestore();
  });

  it("squad เอาของเฟส 2 เมื่อแท็บเฟส 2 มีข้อมูล (ค่าต่อเนื่องล่าสุด)", () => {
    const p1 = makeSheet(3, 0, 14, 11);
    const p2 = makeSheet(1, 0, 18, 11);
    const { squad } = combinePlayerSheets(p1, p2);
    expect(squad.spain).toBe(18); // ของเฟส 2 (ยกยอดต่อจากเฟส 1)
  });

  it("csv2 = null → ใช้เฉพาะเฟส 1 ไม่ล่ม", () => {
    const p1 = makeSheet(4, 2, 15, 13);
    const { sold, squad } = combinePlayerSheets(p1, null);
    expect(sold.spain).toBe(4);
    expect(sold.france).toBe(2);
    expect(squad.spain).toBe(15); // fallback เฟส 1
  });

  it("csv2 พัง (รูปแบบผิด) → degrade เป็นเฟส-1-อย่างเดียว ไม่ throw", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const p1 = makeSheet(5, 0, 16, 11);
    const broken = '"ขยะ","ไม่มี header รอบที่"';
    const { sold, squad } = combinePlayerSheets(p1, broken);
    expect(sold.spain).toBe(5);
    expect(squad.spain).toBe(16); // fallback เฟส 1
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it("เฟส 1 พังต้อง throw (source หลัก)", () => {
    const broken = '"ขยะ"';
    expect(() => combinePlayerSheets(broken, makeSheet(1, 0, 11, 11))).toThrow();
  });
});
