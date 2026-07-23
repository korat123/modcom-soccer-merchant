import { describe, it, expect } from "vitest";
import {
  BASE_PRICE,
  STEP,
  currentPrice,
  remainingCount,
  buyPlayer,
  cancelPlayer,
  isCountrySoldOut,
} from "./pricing";
import { reducer } from "./useSoccerDashboard";
import { makeRoster } from "../data/countries.seed";
import { COUNTRY_META } from "../data/countryMeta";

function roster11(soldCount = 0) {
  const r = makeRoster("test");
  for (let i = 0; i < soldCount; i++) r[i].sold = true;
  return r;
}

describe("currentPrice", () => {
  it("is BASE_PRICE when nothing sold", () => {
    expect(currentPrice(roster11(0))).toBe(BASE_PRICE);
  });

  it("adds one STEP after a single sale", () => {
    expect(currentPrice(roster11(1))).toBe(BASE_PRICE + STEP);
  });

  it("adds STEP * 11 once the whole roster is sold", () => {
    expect(currentPrice(roster11(11))).toBe(BASE_PRICE + STEP * 11);
  });
});

describe("remainingCount", () => {
  it("counts unsold players", () => {
    expect(remainingCount(roster11(0))).toBe(11);
    expect(remainingCount(roster11(4))).toBe(7);
    expect(remainingCount(roster11(11))).toBe(0);
  });
});

describe("buyPlayer", () => {
  it("marks the target player sold, immutably", () => {
    const roster = roster11(0);
    const next = buyPlayer(roster, roster[0].id);
    expect(next).not.toBe(roster);
    expect(next.find((p) => p.id === roster[0].id).sold).toBe(true);
    // original untouched
    expect(roster[0].sold).toBe(false);
  });

  it("returns the SAME reference (no-op) when the player is already sold", () => {
    const roster = roster11(1);
    const soldId = roster[0].id;
    const next = buyPlayer(roster, soldId);
    expect(next).toBe(roster);
  });

  it("returns the SAME reference (no-op) when the player id is unknown", () => {
    const roster = roster11(0);
    const next = buyPlayer(roster, "does-not-exist");
    expect(next).toBe(roster);
  });
});

describe("cancelPlayer", () => {
  it("reverses a sale, immutably", () => {
    const roster = roster11(1);
    const soldId = roster[0].id;
    const next = cancelPlayer(roster, soldId);
    expect(next).not.toBe(roster);
    expect(next.find((p) => p.id === soldId).sold).toBe(false);
  });

  it("returns the SAME reference (no-op) when the player isn't sold", () => {
    const roster = roster11(0);
    const next = cancelPlayer(roster, roster[0].id);
    expect(next).toBe(roster);
  });
});

describe("isCountrySoldOut", () => {
  it("is false when any card remains", () => {
    expect(isCountrySoldOut(roster11(10))).toBe(false);
  });

  it("is true once every card is sold", () => {
    expect(isCountrySoldOut(roster11(11))).toBe(true);
  });

  it("vacuous-truth guard: an empty roster is NOT sold out", () => {
    expect(isCountrySoldOut([])).toBe(false);
  });

  it("guards against malformed (non-array) input", () => {
    expect(isCountrySoldOut(null)).toBe(false);
    expect(isCountrySoldOut(undefined)).toBe(false);
  });
});

// --- sync_sheet_data reducer branch ---------------------------------------
// The sheet mapping is unblocked (2026-07-19): `sold`/`squad` are per-country
// maps already parsed by sheetSource.parsePlayerSheet (sum of "ซื้อนักเตะ"
// rows / latest "นักเตะรวม" row). The reducer now DOES apply `sold` counts
// to roster — in *display* order (FW → MF → DF → GK) rather than roster
// storage order (GK, DF, MF, FW), so the GK card isn't marked sold first.

function makeReducerState() {
  const roster = {};
  for (const code of Object.keys(COUNTRY_META)) {
    roster[code] = makeRoster(code);
  }
  return { roster, sheetData: {}, lastSyncAt: null, syncError: null };
}

const REAL_SOLD = { spain: 9, france: 0 };
const REAL_SQUAD = { spain: 20, france: 11 };

describe("reducer sync_sheet_data", () => {
  it("marks `sold` cards per country and stores squad sizes as sheetData", () => {
    const state = makeReducerState();

    const next = reducer(state, { type: "sync_sheet_data", sold: REAL_SOLD, squad: REAL_SQUAD });

    const spainSoldCount = next.roster.spain.filter((p) => p.sold).length;
    expect(spainSoldCount).toBe(9);
    expect(next.roster.france.every((p) => p.sold === false)).toBe(true);
    expect(next.roster.germany).toBe(state.roster.germany); // untouched country, same reference
    expect(next.sheetData).toEqual(REAL_SQUAD);
  });

  it("marks cards sold in DISPLAY order (FW, MF, DF, GK) — GK is not among the first sold", () => {
    const state = makeReducerState();
    const next = reducer(state, { type: "sync_sheet_data", sold: { spain: 9 }, squad: {} });

    const spainRoster = next.roster.spain;
    // 9 sold = all 3 FW + all 3 MF + all 3 DF; DF #4 and GK remain unsold
    expect(spainRoster.filter((p) => p.position === "FW").every((p) => p.sold)).toBe(true);
    expect(spainRoster.filter((p) => p.position === "MF").every((p) => p.sold)).toBe(true);
    const soldDf = spainRoster.filter((p) => p.position === "DF" && p.sold);
    expect(soldDf.length).toBe(3);
    expect(spainRoster.find((p) => p.position === "GK").sold).toBe(false);
  });

  it("preserves the roster reference for a country whose sold count didn't change", () => {
    const state = makeReducerState();
    const first = reducer(state, { type: "sync_sheet_data", sold: { spain: 9 }, squad: {} });
    const second = reducer(first, { type: "sync_sheet_data", sold: { spain: 9 }, squad: {} });

    expect(second.roster.spain).toBe(first.roster.spain); // no needless localStorage churn
    expect(second.roster).toBe(first.roster);
  });

  it("sets lastSyncAt and clears syncError on a successful sync", () => {
    const state = { ...makeReducerState(), syncError: "old error" };
    const next = reducer(state, { type: "sync_sheet_data", sold: REAL_SOLD, squad: REAL_SQUAD });

    expect(typeof next.lastSyncAt).toBe("number");
    expect(next.syncError).toBeNull();
  });

  it("sync_error action sets syncError without touching lastSyncAt/roster", () => {
    const state = makeReducerState();
    const next = reducer(state, { type: "sync_error", error: "network down" });

    expect(next.syncError).toBe("network down");
    expect(next.lastSyncAt).toBe(state.lastSyncAt);
    expect(next.roster).toBe(state.roster);
  });
});

describe("reducer buy/cancel/reset (roster slice)", () => {
  it("buy dispatches into the correct country's roster only", () => {
    const state = makeReducerState();
    const playerId = state.roster.spain[0].id;
    const next = reducer(state, { type: "buy", country: "spain", playerId });

    expect(next.roster.spain.find((p) => p.id === playerId).sold).toBe(true);
    expect(next.roster.france).toBe(state.roster.france); // other countries untouched
  });

  it("cancel reverses a buy", () => {
    const state = makeReducerState();
    const playerId = state.roster.spain[0].id;
    const bought = reducer(state, { type: "buy", country: "spain", playerId });
    const cancelled = reducer(bought, { type: "cancel", country: "spain", playerId });

    expect(cancelled.roster.spain.find((p) => p.id === playerId).sold).toBe(false);
  });

  it("reset restores a country's roster to a fresh, all-unsold state", () => {
    const state = makeReducerState();
    const playerId = state.roster.spain[0].id;
    const bought = reducer(state, { type: "buy", country: "spain", playerId });
    const resetState = reducer(bought, { type: "reset", country: "spain" });

    expect(resetState.roster.spain.every((p) => p.sold === false)).toBe(true);
  });
});
