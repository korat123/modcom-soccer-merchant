import { useEffect, useReducer, useRef } from "react";
import { createInitialState, makeRoster } from "../data/countries.seed";
import { COUNTRY_META } from "../data/countryMeta";
import { buyPlayer, cancelPlayer } from "./pricing";
import { SHEET_CSV_URL, SHEET_CSV_URL_2, combinePlayerSheets } from "./sheetSource";

// การ์ดที่ "ขายแล้ว" กี่ใบมาจาก Sheet เป็นแค่ตัวเลขนับ (sold count) เท่านั้น
// ไม่รู้ว่าใบไหนถูกขายจริง ๆ — เลือก mark ตามลำดับที่ "แสดงผล" บนสนาม
// (FW บนสุด → MF → DF → GK ล่างสุด, ดู ROW_ORDER ใน SquadView.jsx) แทน
// ลำดับที่เก็บจริงใน roster (GK, DF, MF, FW) เพราะถ้า mark ตามลำดับ roster
// ตรง ๆ การ์ด GK จะโดนตีตราขายก่อนเพื่อนเสมอ ซึ่งดูผิดธรรมชาติบนจอ — นี่คือ
// การเลือกเพื่อการแสดงผลเท่านั้น ไม่ใช่ข้อมูลจริงว่าใครถูกขายก่อนหลัง
const SHEET_SOLD_DISPLAY_ORDER = ["FW", "MF", "DF", "GK"];

function applySoldCountInDisplayOrder(roster, soldCount) {
  const displayOrderIds = [...roster]
    .sort(
      (a, b) =>
        SHEET_SOLD_DISPLAY_ORDER.indexOf(a.position) -
        SHEET_SOLD_DISPLAY_ORDER.indexOf(b.position)
    )
    .map((p) => p.id);
  const soldIds = new Set(displayOrderIds.slice(0, soldCount));
  const next = roster.map((p) => ({ ...p, sold: soldIds.has(p.id) }));

  // คง reference เดิมไว้ถ้าผลลัพธ์เหมือนของเดิมทุกใบ กันไม่ให้ effect ที่
  // mirror ไปยัง localStorage ทำงานทุก 5 วิ ทั้งที่ตัวเลขจาก Sheet ไม่ได้
  // เปลี่ยน (poll ถี่กว่าที่ข้อมูลจะเปลี่ยนจริง)
  const unchanged = roster.every((p, i) => p.sold === next[i].sold);
  return unchanged ? roster : next;
}

export const STORAGE_KEY = "soccer-dashboard-state";

// Bump this whenever the persisted shape changes in a way old saves can't
// satisfy (e.g. required roster fields change, roster length changes).
// Adding a country to COUNTRY_META does NOT require a bump — isValidState
// already rejects saves missing a required country key and falls back to
// a fresh state on its own.
const STATE_VERSION = 1;

const REQUIRED_ROSTER_LENGTH = 11;

function isValidPlayer(player) {
  return (
    player !== null &&
    typeof player === "object" &&
    typeof player.id === "string" &&
    typeof player.position === "string" &&
    typeof player.sold === "boolean"
  );
}

function isValidRoster(roster) {
  return (
    Array.isArray(roster) &&
    roster.length === REQUIRED_ROSTER_LENGTH &&
    roster.every(isValidPlayer)
  );
}

// Validates the *unwrapped* per-country state object: every country in
// COUNTRY_META must be present with a well-formed 11-player roster. This is
// intentionally strict — any mismatch (missing country, wrong roster length,
// player missing required fields) is treated as corrupt/incompatible data.
function isValidState(candidate) {
  if (candidate === null || typeof candidate !== "object" || Array.isArray(candidate)) {
    return false;
  }
  return Object.keys(COUNTRY_META).every((code) => isValidRoster(candidate[code]));
}

// Saves written by this file (going forward) are wrapped as
// { version, data }. Saves that predate the version key (i.e. what's
// currently sitting in real users' localStorage today, unwrapped raw
// per-country state) are still accepted here as "legacy" and handed to
// isValidState as-is — that's what keeps today's in-progress sale data
// from being wiped out by this fix. Only *wrapped* saves whose version
// doesn't match STATE_VERSION are rejected outright.
function unwrapSaved(parsed) {
  if (
    parsed !== null &&
    typeof parsed === "object" &&
    !Array.isArray(parsed) &&
    "version" in parsed &&
    "data" in parsed
  ) {
    if (parsed.version !== STATE_VERSION) return null;
    return parsed.data;
  }
  return parsed;
}

function loadInitialRoster() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const candidate = unwrapSaved(JSON.parse(saved));
      if (isValidState(candidate)) return candidate;
    }
  } catch {
    // malformed JSON / storage inaccessible — fall back to fresh state
  }
  return createInitialState();
}

// Internal reducer state is { roster, sheetData, lastSyncAt, syncError }.
// Only `roster` (per-country rosters, unchanged shape from before) is ever
// persisted to localStorage — the sync-related fields are runtime-only.
// useSoccerDashboard() unwraps `roster` back out as `state` so every
// existing consumer (state[country] etc.) keeps working unmodified.
function initReducerState() {
  return {
    roster: loadInitialRoster(),
    sheetData: {},
    lastSyncAt: null,
    syncError: null,
  };
}

export function reducer(state, action) {
  if (action.type === "buy") {
    const { country, playerId } = action;
    return {
      ...state,
      roster: {
        ...state.roster,
        [country]: buyPlayer(state.roster[country], playerId),
      },
    };
  }
  if (action.type === "cancel") {
    const { country, playerId } = action;
    return {
      ...state,
      roster: {
        ...state.roster,
        [country]: cancelPlayer(state.roster[country], playerId),
      },
    };
  }
  if (action.type === "reset") {
    const { country } = action;
    return {
      ...state,
      roster: {
        ...state.roster,
        [country]: makeRoster(country),
      },
    };
  }
  if (action.type === "sync_sheet_data") {
    // sold/squad มาจาก parsePlayerSheet (ผลรวมแถว "ซื้อนักเตะ" ทุกรอบ /
    // แถว "นักเตะรวม" ล่าสุด ต่อประเทศ) — ปลดบล็อกแล้วเมื่อ 2026-07-19:
    // ผู้ใช้ชี้ตำแหน่งเซลล์ที่ถูกต้องใน Sheet มาให้ ตอนนี้ sync แตะ
    // state.roster ได้จริง (เดิมห้ามไว้เพราะไม่รู้คอลัมน์ที่ถูกต้อง)
    const { sold, squad } = action;
    let rosterChanged = false;
    const nextRoster = { ...state.roster };

    for (const code of Object.keys(COUNTRY_META)) {
      const soldCount = sold[code];
      if (soldCount === undefined) continue;
      const nextCountryRoster = applySoldCountInDisplayOrder(state.roster[code], soldCount);
      if (nextCountryRoster !== state.roster[code]) {
        nextRoster[code] = nextCountryRoster;
        rosterChanged = true;
      }
    }

    return {
      ...state,
      roster: rosterChanged ? nextRoster : state.roster,
      sheetData: squad,
      lastSyncAt: Date.now(),
      syncError: null,
    };
  }
  if (action.type === "sync_error") {
    return { ...state, syncError: action.error };
  }
  return state;
}

export function useSoccerDashboard(syncMode) {
  const [reducerState, dispatch] = useReducer(reducer, undefined, initReducerState);
  const { roster, sheetData, lastSyncAt, syncError } = reducerState;

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ version: STATE_VERSION, data: roster })
      );
    } catch {
      // storage unavailable/full — app keeps running without persistence
    }
  }, [roster]);

  // React 18 StrictMode (dev only) intentionally mounts effects twice in a
  // row (mount → cleanup → mount) to surface missing-cleanup bugs. Without
  // this guard that fires two initial GET requests instead of one. The ref
  // is reset on a macrotask so a *genuine* later remount (e.g. syncMode
  // toggled off then on again) still fetches immediately — only the
  // synchronous StrictMode double-invoke gets skipped.
  const skipNextInitialFetchRef = useRef(false);

  useEffect(() => {
    // ห้ามยิง request ถ้าปิดโหมด sync อยู่ หรือยังไม่ได้ตั้งค่า VITE_SHEET_ID
    if (!syncMode || !SHEET_CSV_URL) return;

    let mounted = true;

    async function fetchData() {
      try {
        // GET เท่านั้น — อ่าน Sheet ของทีมเพื่อนผ่าน gviz CSV export โดยตรง
        // ไม่ผ่าน Apps Script ของทีมเพื่อนเลย ห้ามส่ง method/body อื่นใด
        // ดึงสองแท็บ (เฟส 1 + เฟส 2) แล้วนับยอดขายต่อเนื่องรวมกัน (user ยืนยัน
        // 2026-07-22 ว่านับต่อเนื่องจนจบกิจกรรม) — เฟส 1 จำเป็น (พังแล้ว throw)
        // ส่วนเฟส 2 best-effort ถ้าล้มเหลว combinePlayerSheets จะ degrade เป็น
        // เฟส-1-อย่างเดียวเอง
        const [r1, r2] = await Promise.allSettled([
          fetch(SHEET_CSV_URL),
          SHEET_CSV_URL_2 ? fetch(SHEET_CSV_URL_2) : Promise.reject(new Error("no phase-2 url")),
        ]);

        if (r1.status !== "fulfilled" || !r1.value.ok) throw new Error("Failed to fetch");
        const csv1 = await r1.value.text();
        const csv2 =
          r2.status === "fulfilled" && r2.value.ok ? await r2.value.text() : null;

        const { sold, squad } = combinePlayerSheets(csv1, csv2);

        if (mounted) {
          dispatch({ type: "sync_sheet_data", sold, squad });
        }
      } catch (err) {
        console.error("Error polling Google Sheet CSV:", err);
        if (mounted) {
          dispatch({ type: "sync_error", error: String(err?.message || err) });
        }
      }
    }

    if (!skipNextInitialFetchRef.current) {
      skipNextInitialFetchRef.current = true;
      fetchData();
    }

    // Poll ทุก 5 วิ (จากเดิม 3 วิ) — CSV export หนักกว่า JSON เดิมของ
    // Apps Script
    const interval = setInterval(fetchData, 5000);
    return () => {
      mounted = false;
      clearInterval(interval);
      setTimeout(() => {
        skipNextInitialFetchRef.current = false;
      }, 0);
    };
  }, [syncMode]);

  function buy(country, playerId) {
    dispatch({ type: "buy", country, playerId });
  }

  function cancel(country, playerId) {
    dispatch({ type: "cancel", country, playerId });
  }

  function reset(country) {
    dispatch({ type: "reset", country });
  }

  return { state: roster, sheetData, lastSyncAt, syncError, buy, cancel, reset };
}
