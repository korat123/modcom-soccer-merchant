import { SHEET_CSV_URL } from "../lib/sheetSource";

export default function SyncModeToggle({ syncMode, toggleSyncMode }) {
  const disabled = !SHEET_CSV_URL;

  return (
    <button
      onClick={toggleSyncMode}
      disabled={disabled}
      title={disabled ? "ยังไม่ได้ตั้งค่า VITE_SHEET_ID" : undefined}
      className="flex items-center gap-1.5 bg-white/90 hover:bg-white rounded-full shadow-lg px-4 py-2 font-bold text-sm text-gray-700 active:scale-95 transition disabled:opacity-30 disabled:hover:bg-white/90 disabled:active:scale-100"
    >
      {syncMode ? "🔄 ซิงก์จาก Sheet" : "🔌 โหมดออฟไลน์"}
    </button>
  );
}
