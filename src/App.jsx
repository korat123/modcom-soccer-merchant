import { useEffect, useState } from "react";
import CountrySelect from "./pages/CountrySelect";
import SquadView from "./pages/SquadView";
import { useSoccerDashboard } from "./lib/useSoccerDashboard";
import { useSyncMode } from "./lib/useSyncMode";
import ErrorBoundary from "./components/ErrorBoundary";
import StageFrame from "./components/StageFrame";
import { COUNTRY_META } from "./data/countryMeta";

const SELECTED_COUNTRY_KEY = "soccer-dashboard-selected-country";

function loadInitialCountry() {
  try {
    const saved = localStorage.getItem(SELECTED_COUNTRY_KEY);
    if (saved && Object.prototype.hasOwnProperty.call(COUNTRY_META, saved)) {
      return saved;
    }
  } catch {
    // localStorage unavailable (private mode / blocked cookies) — use default
  }
  return null;
}

function App() {
  const { syncMode, toggleSyncMode } = useSyncMode();
  // หมายเหตุ: hook ยังคืน `sheetData` (ขนาดทีมจากแถว "นักเตะรวม") อยู่ แต่
  // ไม่ได้ใช้แล้วตั้งแต่ 2026-07-19 ที่เอาบรรทัด "ทีม: N คน" ออกจากการ์ด
  // — คงไว้ใน hook เพราะ parse มาแล้วและมีเทสต์คุม เผื่อได้ใช้ภายหลัง
  const { state, lastSyncAt, syncError, buy, cancel, reset } =
    useSoccerDashboard(syncMode);
  const [country, setCountry] = useState(loadInitialCountry);

  useEffect(() => {
    try {
      if (country) {
        localStorage.setItem(SELECTED_COUNTRY_KEY, country);
      } else {
        localStorage.removeItem(SELECTED_COUNTRY_KEY);
      }
    } catch {
      // storage unavailable/full — selection still works for this session
    }
  }, [country]);

  if (!country) {
    return (
      <StageFrame>
        <CountrySelect
          state={state}
          onSelect={setCountry}
          syncMode={syncMode}
          toggleSyncMode={toggleSyncMode}
          lastSyncAt={lastSyncAt}
          syncError={syncError}
        />
      </StageFrame>
    );
  }

  return (
    <StageFrame>
      <SquadView
        country={country}
        roster={state[country]}
        onBuy={buy}
        onCancel={(c, playerId) => cancel(c, playerId)}
        onReset={() => reset(country)}
        onBack={() => setCountry(null)}
        syncMode={syncMode}
        toggleSyncMode={toggleSyncMode}
        lastSyncAt={lastSyncAt}
        syncError={syncError}
      />
    </StageFrame>
  );
}

export default function AppWithErrorBoundary() {
  return (
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}
