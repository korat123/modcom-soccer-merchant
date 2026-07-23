import { useEffect, useState } from "react";
import { SHEET_CSV_URL } from "./sheetSource";

const STORAGE_KEY = "soccer-dashboard-sync-mode";
// เปิด sync ให้อัตโนมัติถ้าตั้งค่า VITE_SHEET_ID ไว้แล้ว (มี URL ให้ดึงจริง) —
// ค่านี้เป็นแค่ fallback เมื่อยังไม่เคยมีการบันทึกค่าไว้ใน localStorage เท่านั้น
// ถ้า user เคยกดปิด/เปิดเองมาก่อน ค่าที่บันทึกไว้ ("true"/"false") ชนะเสมอ
const DEFAULT_SYNC_MODE = Boolean(SHEET_CSV_URL);

function loadInitialSyncMode() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "true") return true;
    if (saved === "false") return false;
  } catch {
    // localStorage unavailable (private mode / blocked cookies) — use default
  }
  return DEFAULT_SYNC_MODE;
}

export function useSyncMode() {
  const [syncMode, setSyncMode] = useState(loadInitialSyncMode);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, String(syncMode));
    } catch {
      // storage unavailable/full — toggle still works for this session
    }
  }, [syncMode]);

  function toggleSyncMode() {
    setSyncMode((s) => !s);
  }

  return { syncMode, setSyncMode, toggleSyncMode };
}
