import { COUNTRY_META } from "../data/countryMeta";
import { currentPrice, remainingCount } from "../lib/pricing";
import { useUiScale } from "../lib/useUiScale";
import ZoomControl from "../components/ZoomControl";
import SyncModeToggle from "../components/SyncModeToggle";
import SyncStatusBar from "../components/SyncStatusBar";

export default function CountrySelect({
  state,
  onSelect,
  syncMode,
  toggleSyncMode,
  lastSyncAt,
  syncError,
}) {
  const uiScale = useUiScale();

  return (
    <div
      className="h-full w-full overflow-hidden flex flex-col items-center"
      style={{
        paddingTop: "100px", // Reserve space for the top-left KMUTT logo
        paddingBottom: 84, // Reserve space for the bottom banner (fixed 1920x1080 stage — see StageFrame)
      }}
    >
      {syncMode && <SyncStatusBar lastSyncAt={lastSyncAt} syncError={syncError} />}

      <div className="fixed top-6 right-6 z-50 flex items-center gap-3">
        <SyncModeToggle syncMode={syncMode} toggleSyncMode={toggleSyncMode} />
        <ZoomControl {...uiScale} />
      </div>

      {/* This inner container scrolls safely between the top and bottom graphics */}
      <div className="w-full flex-1 overflow-y-auto flex flex-col items-center">
        {/* ระยะห่าง/ขนาดในบล็อกนี้ถูกจูนไว้ให้การ์ดทั้ง 10 ประเทศ (2 แถว)
            พอดีเวทีสูง 1080px โดยไม่ต้อง scroll — ค่าพวกนี้ได้มาจากการวัด
            `scrollHeight - clientHeight` จริงในเบราว์เซอร์จนได้ 0 พอดี
            ⚠️ ถ้าจะเพิ่มบรรทัดในการ์ดหรือขยายข้อความอีก ต้องวัดใหม่ทุกครั้ง
            (เคยพลาดมาแล้ว: ตอนขยาย "ขายไปแล้ว" การ์ดสูงขึ้นจนแถวล่างล้น
            ออกไป 217px ต้อง scroll ถึงจะเห็น 5 ประเทศสุดท้าย) */}
        <div
          className="my-auto w-full flex flex-col items-center gap-6 py-4"
          style={{ zoom: uiScale.scale }}
        >
          <h1 className="text-6xl font-extrabold text-white drop-shadow-lg tracking-wide text-center">
            ร้านค้านักเตะ
          </h1>

          <div className="grid grid-cols-5 gap-6 px-8">
        {Object.entries(COUNTRY_META).map(([code, meta]) => {
          const roster = state[code];
          const remaining = remainingCount(roster);
          const sold = roster.length - remaining;
          const price = currentPrice(roster);

          return (
            <button
              key={code}
              onClick={() => onSelect(code)}
              className="flex flex-col items-center gap-2.5 bg-white/90 hover:bg-white hover:scale-105 transition rounded-2xl px-6 py-4 shadow-lg"
            >
              <span
                className={`fi fi-${meta.flag} rounded shadow`}
                style={{ width: "5.5rem", aspectRatio: "4 / 3" }}
              />
              <span className="text-2xl font-semibold text-gray-800">{meta.label}</span>

              {/* ลำดับความเด่น: ราคา (ใหญ่สุด) → ซื้อได้/ซื้อไปแล้ว ขนาด
                  เท่ากันเป็นคู่เขียว-แดง เพื่อให้อ่านเทียบกันได้ทันที
                  บรรทัด "ทีม: N คน" ถูกเอาออกเมื่อ 2026-07-19 เพราะมีแสดง
                  อยู่แล้วบนจออีกเครื่อง (ระบบของทีมเพื่อน) */}
              <div className="flex flex-col items-center gap-1.5 w-full">
                <span className="text-3xl font-extrabold text-white bg-amber-500 rounded-full px-5 py-1 shadow">
                  ราคา {price}
                </span>
                <span className="text-2xl font-bold text-emerald-700">
                  ซื้อได้ {remaining} คน
                </span>
                <span className="text-2xl font-extrabold text-red-600">
                  ซื้อไปแล้ว {sold} คน
                </span>
              </div>
            </button>
          );
        })}
      </div>
      </div>
      </div>
    </div>
  );
}
