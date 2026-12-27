import { describe, it, expect } from "vitest";
import { ADR_FINANCIALS_CCY, FALLBACK_FX } from "../constants.ts";
import { sanitizedNetIncome, resolveDividendYield } from "./api.ts";

// ── FALLBACK_FX coverage ──────────────────────────────────────────────────

describe("FALLBACK_FX has entries for all ADR currencies", () => {
  it("every ADR_FINANCIALS_CCY currency has a FALLBACK_FX[ccyUSD] entry", () => {
    const currencies = new Set(Object.values(ADR_FINANCIALS_CCY));
    for (const ccy of currencies) {
      const key = `${ccy}USD`;
      expect(FALLBACK_FX[key], `Missing FALLBACK_FX entry: ${key}`).toBeGreaterThan(0);
    }
  });

  it("MXNUSD fallback is reasonable (~0.04–0.08)", () => {
    expect(FALLBACK_FX["MXNUSD"]).toBeGreaterThan(0.04);
    expect(FALLBACK_FX["MXNUSD"]).toBeLessThan(0.08);
  });

  it("BRLUSD fallback is reasonable (~0.10–0.25)", () => {
    expect(FALLBACK_FX["BRLUSD"]).toBeGreaterThan(0.10);
    expect(FALLBACK_FX["BRLUSD"]).toBeLessThan(0.25);
  });
});

// ── sanitizedNetIncome — FMP netIncome corruption guard ───────────────────
// FMP occasionally returns a corrupted netIncome (e.g. $222,800 instead of
// $222.8M) while epsDiluted on the same row is correct.
// When derivedEps (netIncome / shares) diverges from reportedEps by >50%,
// the function returns reportedEps × shares instead.

describe("sanitizedNetIncome — netIncome corruption detection", () => {
  it("normal case: values agree — returns netIncome unchanged", () => {
    // derivedEps = 100M / 100M = 1.00, reportedEps = 1.00 → no divergence
    const result = sanitizedNetIncome(
      { netIncome: 100_000_000, epsDiluted: 1.00, weightedAverageShsOutDil: 100_000_000 },
      100_000_000,
    );
    expect(result).toBe(100_000_000);
  });

  it("corrupted — netIncome ~1000× too small: returns epsDiluted × shares", () => {
    // FMP bug: $222,800 reported instead of $222.8M
    // derivedEps = 222_800 / 100M = 0.002228 vs reportedEps = 2.228 → >50% diverge
    const result = sanitizedNetIncome(
      { netIncome: 222_800, epsDiluted: 2.228, weightedAverageShsOutDil: 100_000_000 },
      100_000_000,
    );
    expect(result).toBeCloseTo(2.228 * 100_000_000, 0);
  });

  it("corrupted — netIncome ~1000× too large: corrects downward", () => {
    // derivedEps = 222.8B / 100M = 2228 vs reportedEps = 2.228 → >50% diverge
    const result = sanitizedNetIncome(
      { netIncome: 222_800_000_000, epsDiluted: 2.228, weightedAverageShsOutDil: 100_000_000 },
      100_000_000,
    );
    expect(result).toBeCloseTo(2.228 * 100_000_000, 0);
  });

  it("near-zero both — skips divergence check, returns netIncome", () => {
    // Both < 0.001: treated as "near zero", no correction applied
    const result = sanitizedNetIncome(
      { netIncome: 0.000005, epsDiluted: 0.000005, weightedAverageShsOutDil: 1_000_000 },
      1_000_000,
    );
    expect(result).toBe(0.000005);
  });

  it("missing epsDiluted — no correction possible, returns netIncome", () => {
    // Without reportedEps, the divergence check is skipped entirely
    const result = sanitizedNetIncome(
      { netIncome: 100_000_000, weightedAverageShsOutDil: 100_000_000 },
      100_000_000,
    );
    expect(result).toBe(100_000_000);
  });

  it("negative netIncome (valid loss) — within tolerance, returned unchanged", () => {
    // derivedEps = -50M / 100M = -0.50, reportedEps = -0.50 → agree
    const result = sanitizedNetIncome(
      { netIncome: -50_000_000, epsDiluted: -0.50, weightedAverageShsOutDil: 100_000_000 },
      100_000_000,
    );
    expect(result).toBe(-50_000_000);
  });

  it("falls back to fallbackShares when weightedAverageShsOutDil is absent", () => {
    // Uses fallbackShares (2nd arg) when income statement row has no share count
    const result = sanitizedNetIncome(
      { netIncome: 200_000_000, epsDiluted: 2.00 },
      100_000_000,  // fallbackShares
    );
    // derivedEps = 200M / 100M = 2.00, reportedEps = 2.00 → agree
    expect(result).toBe(200_000_000);
  });
});

// ── Forward dividend yield — resolveDividendYield waterfall ───────────────
// Exercises the REAL production resolver (api.ts) rather than a re-implemented
// copy, so the tiers can't silently drift out of sync with the pipeline.
//
// Regression context: FMP's stable API has no quote.dividendYield field and
// renamed profile.lastDiv → profile.lastDividend, and commit 8870829 dropped
// the /dividends tier. Together that made yield resolve to 0% for every
// dividend payer (e.g. WSM), silently shaving ~1.3pp off the blended rate.

describe("resolveDividendYield — Tier 1 (/dividends history)", () => {
  // WSM regression: ~$0.76 quarterly dividend at ~$227.53 ⇒ ~1.34% forward yield.
  it("WSM resolves to ≈1.3–1.4%, not 0", () => {
    const res = resolveDividendYield({
      divHistory: [
        { date: "2025-05-23", adjDividend: 0.76, frequency: "Quarterly" },
        { date: "2025-02-21", adjDividend: 0.76, frequency: "Quarterly" },
        { date: "2024-11-22", adjDividend: 0.66, frequency: "Quarterly" },
        { date: "2024-08-23", adjDividend: 0.66, frequency: "Quarterly" },
      ],
      quote: { dividendYield: undefined },        // stable /quote omits this field
      profile: { lastDividend: 3.04 },
      livePrice: 227.53,
      epsScale: 1,
      fxRate: 1,
    });
    expect(res.dividendYield).toBeGreaterThan(1.3);
    expect(res.dividendYield).toBeLessThan(1.4);
    expect(res.dividendYield).toBeCloseTo((0.76 * 4) / 227.53 * 100, 2); // ≈1.336%
    expect(res.unavailable).toBe(false);
  });

  it("filters an outlier special dividend (>3× median) using the median", () => {
    const res = resolveDividendYield({
      divHistory: [
        { date: "2025-05-23", adjDividend: 5.00, frequency: "Quarterly" }, // special
        { date: "2025-02-21", adjDividend: 0.50, frequency: "Quarterly" },
        { date: "2024-11-22", adjDividend: 0.50, frequency: "Quarterly" },
        { date: "2024-08-23", adjDividend: 0.50, frequency: "Quarterly" },
      ],
      quote: {},
      profile: {},
      livePrice: 100,
      epsScale: 1,
      fxRate: 1,
    });
    // Uses median $0.50 × 4 / $100 = 2%, not the $5.00 special.
    expect(res.dividendYield).toBeCloseTo(2, 4);
  });

  it("infers frequency from record spacing when the frequency field is absent", () => {
    const res = resolveDividendYield({
      divHistory: [
        { date: "2025-06-01", adjDividend: 0.25 },
        { date: "2025-03-01", adjDividend: 0.25 },
        { date: "2024-12-01", adjDividend: 0.25 },
      ],
      quote: {},
      profile: {},
      livePrice: 50,
      epsScale: 1,
      fxRate: 1,
    });
    // ~90-day gaps ⇒ quarterly (×4): 0.25 × 4 / 50 = 2%.
    expect(res.dividendYield).toBeCloseTo(2, 4);
  });
});

describe("resolveDividendYield — Tier 2 (quote.dividendYield)", () => {
  it("scales a fractional quote yield to a percentage", () => {
    const res = resolveDividendYield({
      divHistory: null,
      quote: { dividendYield: 0.0134 },   // fraction form
      profile: {},
      livePrice: 227.53,
      epsScale: 1,
      fxRate: 1,
    });
    expect(res.dividendYield).toBeCloseTo(1.34, 4);
  });

  it("passes through an already-percent quote yield", () => {
    const res = resolveDividendYield({
      divHistory: null,
      quote: { dividendYield: 2.5 },
      profile: {},
      livePrice: 100,
      epsScale: 1,
      fxRate: 1,
    });
    expect(res.dividendYield).toBeCloseTo(2.5, 4);
  });
});

describe("resolveDividendYield — Tier 3 (profile.lastDividend)", () => {
  it("treats stable profile.lastDividend as the annual rate (no frequency multiplier)", () => {
    const res = resolveDividendYield({
      divHistory: null,
      quote: {},
      profile: { lastDividend: 3.04 },   // trailing annual dividend per share
      livePrice: 227.53,
      epsScale: 1,
      fxRate: 1,
    });
    expect(res.dividendYield).toBeCloseTo(3.04 / 227.53 * 100, 4); // ≈1.336%
    expect(res.unavailable).toBe(false);
  });

  it("accepts the legacy lastDiv alias when lastDividend is absent", () => {
    const res = resolveDividendYield({
      divHistory: null,
      quote: {},
      profile: { lastDiv: 3.04 },
      livePrice: 227.53,
      epsScale: 1,
      fxRate: 1,
    });
    expect(res.dividendYield).toBeCloseTo(3.04 / 227.53 * 100, 4);
  });

  it("applies epsScale and fxRate for foreign ADRs", () => {
    const res = resolveDividendYield({
      divHistory: null,
      quote: {},
      profile: { lastDividend: 8 },      // per-ordinary-share, home currency
      livePrice: 50,
      epsScale: 8,
      fxRate: 0.138,
    });
    expect(res.dividendYield).toBeCloseTo((8 / 8) * 0.138 / 50 * 100, 4);
  });
});

describe("resolveDividendYield — never silently zero for a known payer", () => {
  // General guard: any ticker with a nonzero dividend on the profile endpoint
  // must NOT silently resolve to 0% — either a real yield or "unavailable".
  it("surfaces 'unavailable' when a dividend exists but no yield can be computed", () => {
    const res = resolveDividendYield({
      divHistory: [],                     // /dividends feed failed / empty
      quote: {},                          // no quote yield
      profile: { lastDividend: 3.04 },    // profile confirms a dividend exists
      livePrice: 0,                       // …but no live price to compute against
      epsScale: 1,
      fxRate: 1,
    });
    expect(res.dividendYield).toBe(0);
    expect(res.unavailable).toBe(true);
    expect(res.divNote).toMatch(/unavailable/i);
  });

  it("falls back to the profile yield when the /dividends feed is empty but a price exists", () => {
    const res = resolveDividendYield({
      divHistory: [],
      quote: {},
      profile: { lastDividend: 3.04 },
      livePrice: 227.53,
      epsScale: 1,
      fxRate: 1,
    });
    // Must not silently zero out — resolves via Tier 3 instead.
    expect(res.dividendYield).toBeGreaterThan(0);
    expect(res.unavailable).toBe(false);
  });

  it("returns a clean 0 (not 'unavailable') for a genuine non-payer", () => {
    const res = resolveDividendYield({
      divHistory: [],
      quote: {},
      profile: {},                        // no dividend anywhere
      livePrice: 100,
      epsScale: 1,
      fxRate: 1,
    });
    expect(res.dividendYield).toBe(0);
    expect(res.unavailable).toBe(false);
  });
});
