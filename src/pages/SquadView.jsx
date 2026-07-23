import { useEffect, useRef, useState } from "react";
import { COUNTRY_META } from "../data/countryMeta";
import { currentPrice, isCountrySoldOut, BASE_PRICE } from "../lib/pricing";
import { useUiScale } from "../lib/useUiScale";
import ZoomControl from "../components/ZoomControl";
import SyncModeToggle from "../components/SyncModeToggle";
import SyncStatusBar from "../components/SyncStatusBar";
import PlayerCard from "../components/PlayerCard";

const ROW_ORDER = ["FW", "MF", "DF", "GK"];

// --- Auto-fit layout constants -------------------------------------------
// These are fixed px (NOT rem/Tailwind-scale) on purpose: useUiScale
// returns a plain scale number (it no longer drives root font-size itself —
// each consumer applies it its own way; here it multiplies cardWidth below).
// Using fixed px for paddings/gaps keeps the math deterministic at every
// zoom level and viewport size instead of letting them grow with zoom and
// quietly re-introduce the 1080p overflow bug. Card size is the single knob
// that adapts.
const PAGE_TOP_PADDING = 12;
const PAGE_HORIZONTAL_PADDING = 24;
const HEADER_TO_FIELD_GAP = 12;
const ROW_GAP = 10;
const CARD_GAP = 14;
const FIELD_BOTTOM_PADDING = 8;
const CARD_ASPECT_H_OVER_W = 707 / 500; // matches the card frame art, do not change
const MIN_CARD_WIDTH = 90;
const MAX_CARD_WIDTH = 320;
// The white "MODCOM CUP" banner is baked into bg-main.png, 84px tall at the
// fixed 1920x1080 stage (see StageFrame — the whole page now lives inside
// that fixed-size coordinate space, so this is a plain constant, not scaled
// against the real viewport anymore).
const BOTTOM_BANNER_PX_AT_1080 = 84;

export default function SquadView({
  country,
  roster,
  onBuy,
  onCancel,
  onReset,
  onBack,
  syncMode,
  toggleSyncMode,
  lastSyncAt,
  syncError,
}) {
  const meta = COUNTRY_META[country];
  const price = currentPrice(roster);
  const soldOut = isCountrySoldOut(roster);
  const uiScale = useUiScale();
  const headerRef = useRef(null);
  const [cardWidth, setCardWidth] = useState(160);

  const rows = ROW_ORDER.map((position) => ({
    position,
    players: roster.filter((p) => p.position === position),
  }));
  const widestRowCount = Math.max(...rows.map((r) => r.players.length));

  // Recompute the card size that lets all 4 rows fit the fixed 1920x1080
  // stage with no scroll. Driven by a ResizeObserver on the header (its
  // height changes with zoom, asynchronously, via useUiScale's own effect)
  // rather than depending on uiScale.scale directly, since we can't rely on
  // effect ordering between this component and useUiScale's font-size
  // effect. No window resize listener needed anymore — StageFrame handles
  // real viewport/monitor changes by scaling the whole fixed-size stage.
  useEffect(() => {
    function recalc() {
      // ต้องใช้ offsetHeight ห้ามใช้ getBoundingClientRect().height เด็ดขาด —
      // StageFrame ครอบทั้งแอปด้วย `transform: scale()` ทำให้ค่าจาก
      // getBoundingClientRect() ถูกย่อตามไปด้วย (เช่นที่จอ 1280×720 scale
      // = 0.667 จะได้ 111px แทนที่จะเป็น 166px จริง) แล้ว availableHeight
      // จะถูกคิดเกินไป ~55px ทำให้การ์ดใหญ่เกินจนล้นจอต้อง scroll
      // ส่วน offsetHeight เป็นค่า layout ไม่โดน transform กระทบ
      const headerHeight = headerRef.current ? headerRef.current.offsetHeight : 0;
      // Fixed 1920x1080 coordinates — StageFrame scales the whole stage to
      // fit the real viewport, so this component never needs to know the
      // real viewport size anymore.
      const viewportH = 1080;
      const viewportW = 1920;

      const availableHeight =
        viewportH -
        PAGE_TOP_PADDING -
        headerHeight -
        HEADER_TO_FIELD_GAP -
        ROW_GAP * (ROW_ORDER.length - 1) -
        FIELD_BOTTOM_PADDING -
        BOTTOM_BANNER_PX_AT_1080;
      const availableWidth =
        viewportW - PAGE_HORIZONTAL_PADDING * 2 - CARD_GAP * (widestRowCount - 1);
      const widthFromWidth = availableWidth / widestRowCount;

      // All 4 rows must fit the viewport height with zero scrolling at
      // zoom 1.0 (measured regression: commit 0a09ec1 dropped this height
      // constraint, leaving the GK row at y 984→1238 in a 1069px viewport —
      // completely invisible without scrolling). Cap card width by BOTH the
      // widest row's available width AND the height budget split evenly
      // across the 4 rows, in addition to the 180px comfort cap. The inner
      // overflow-y-auto below stays only as a safety net for extreme zoom.
      const cardHeightMax = availableHeight / ROW_ORDER.length;
      const widthFromHeight = cardHeightMax / CARD_ASPECT_H_OVER_W;
      const next = Math.min(180, widthFromWidth, widthFromHeight, MAX_CARD_WIDTH);
      setCardWidth(Math.max(MIN_CARD_WIDTH, Math.floor(next)) * uiScale.scale);
    }

    recalc();
    // Header height still changes with zoom (via useUiScale), so the
    // ResizeObserver stays. The window `resize` listener is gone: the whole
    // stage now lives in fixed 1920x1080 coordinates (see StageFrame), so a
    // real window resize no longer changes any of these numbers directly —
    // StageFrame's own transform handles that instead.
    const ro = new ResizeObserver(recalc);
    if (headerRef.current) ro.observe(headerRef.current);
    return () => {
      ro.disconnect();
    };
  }, [widestRowCount, uiScale.scale]); // Add uiScale.scale as a dependency

  function handleReset() {
    const confirmed = window.confirm(
      `รีเซ็ต ${meta.label}? การกระทำนี้จะล้างการขายทั้งหมดและคืนการ์ดทั้ง ${roster.length} ใบกลับไปที่ราคาเริ่มต้น ${BASE_PRICE}`
    );
    if (confirmed) onReset();
  }

  return (
    <div
      className="h-full w-full overflow-hidden flex flex-col items-center"
      style={{
        paddingTop: PAGE_TOP_PADDING,
        paddingBottom: BOTTOM_BANNER_PX_AT_1080 + FIELD_BOTTOM_PADDING,
      }}
    >
      {syncMode && <SyncStatusBar lastSyncAt={lastSyncAt} syncError={syncError} />}

      <div className="w-full flex-1 overflow-y-auto flex flex-col items-center px-[24px]">
        <div ref={headerRef} className="w-full max-w-7xl mx-auto flex flex-col items-center gap-4 pt-6 pb-2">
          <div className="w-full flex items-center justify-between px-4 sm:px-8">
            <button
              onClick={onBack}
              className="bg-white hover:bg-gray-100 active:scale-95 transition rounded-full px-5 py-2.5 font-bold shadow-xl flex items-center gap-2 text-gray-800"
            >
              <span className="text-xl leading-none">←</span> Back
            </button>

            <div className="flex items-center gap-3">
              <SyncModeToggle syncMode={syncMode} toggleSyncMode={toggleSyncMode} />
              <ZoomControl {...uiScale} />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 bg-black/40 backdrop-blur-sm border border-white/10 px-8 py-3.5 rounded-full shadow-2xl">
            <span className={`fi fi-${meta.flag} text-4xl rounded-sm shadow-md`} />
            <h1 className="text-4xl font-extrabold text-white drop-shadow-md tracking-wider">
              {meta.label}
            </h1>
            <div className="hidden sm:block w-1 h-8 bg-white/20 rounded-full mx-2" />
            <span className="bg-amber-500 text-white font-extrabold px-5 py-2 rounded-full shadow-lg text-xl tracking-wide">
              ราคาปัจจุบัน {price}
            </span>
            {soldOut && (
              <span className="bg-red-600 text-white font-extrabold px-4 py-2 rounded-full shadow-lg tracking-wider">
                SOLD OUT
              </span>
            )}
            {!syncMode && (
              <button
                onClick={handleReset}
                className="bg-white/90 hover:bg-white active:scale-95 transition rounded-full px-4 py-2 font-bold text-red-600 shadow-lg text-sm tracking-wide"
              >
                ↺ Reset country
              </button>
            )}
          </div>
        </div>

        <div
          className="flex flex-col items-center min-h-0"
          style={{ marginTop: HEADER_TO_FIELD_GAP, gap: ROW_GAP }}
        >
        {rows.map(({ position, players }) => (
          <div
            key={position}
            className="flex flex-wrap justify-center"
            style={{ gap: CARD_GAP }}
          >
            {players.map((player) => (
              <PlayerCard
                key={player.id}
                player={player}
                price={price}
                flag={meta.flag}
                cardWidth={cardWidth}
                onBuy={() => onBuy(country, player.id)}
                onCancel={() => onCancel(country, player.id)}
                readOnly={syncMode}
              />
            ))}
          </div>
        ))}
      </div>
      </div>
    </div>
  );
}
