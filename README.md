# TUP Calculator

**Live at [tupcalculator.org](https://tupcalculator.org)**

Automating my favorite way of evaluating growth stocks: calculating the time until payback. My hope is that this tool makes it easy for anyone to understand whether a stock is a good investment or not by making sense of the numbers. No more throwing darts at a chart; find confidence and understanding in what you own.

---

## System Architecture

TUP Calculator is a single-page React 19 application built with TypeScript and Vite. The static frontend is served from an EC2 instance via Nginx, which also reverse-proxies API requests to an Express server that handles FMP communication and server-side computations. All TUP payback calculations happen client-side in the browser.

```
+-------------------------------------------------------------+
|  Browser                                                    |
|                                                             |
|  React 19 SPA (tupcalculator.org)                           |
|  +-------------+  +----------------+  +------------------+  |
|  | HeroSearch  |->| lookupTicker   |->| calcTUP(inp,mode)|  |
|  | DiceRoll    |  | (api.ts)       |  | (calcTUP.ts)     |  |
|  +-------------+  +-------+--------+  +--------+---------+  |
|                           |                    |            |
|                 9 parallel        +------+-----------+      |
|                 /api/fmp/* reqs   | VerdictCard      |      |
|                           |       | ValuationContext |      |
|                           |       | CompanyScorecard |      |
|                           |       | Table            |      |
|                           |       +------------------+      |
|                           |                                 |
+---------------------------|---------------------------------+
                            |       
                            v       
+-------------------------------------------------------------+
|  EC2 Instance (Ubuntu)                                      |
|                                                             |
|  Nginx                                                      |
|  ├─ Serves static dist/ files (HTML, JS, CSS)               |
|  └─ Reverse-proxies /api/* → Express :3001                  |
|                                                             |
|  Express Proxy (:3001)                                      |
|  ├─ /fmp/:endpoint  — FMP API proxy (hides key, caches)     |
|  ├─ /search          — Ticker search with dedup             |
|  └─ /industry-growth — Peer blended growth median (server)  |
|                           |                                 |
+---------------------------|─────────────────────────────────+
                            |
                            v
                 Financial Modeling Prep API
                 (financialmodelingprep.com/stable)
```

**What runs where:**
- **Browser** — All TUP payback calculations (`calcTUP`), lifecycle classification, VDR fade, UI rendering
- **EC2 (Express)** — FMP API proxying (key hiding + response caching), ticker search dedup, industry peer growth computation
- **FMP** — Raw financial data (prices, EPS, balance sheets, analyst estimates)

### Source Layout

```
src/
├── App.tsx                  # Root component — all state, layout, orchestration
├── styles/                  # base.css (tokens, resets), machine.css (cabinet), parts.css (contents)
├── assets/                  # Pixel textures, made by scripts/make-textures.mjs
├── hooks/
│   ├── useTickerFetch.ts     # Ticker lookup orchestration hook (extracted from App)
│   └── useTickerFetch.types.ts
├── lib/
│   ├── api.ts               # FMP data fetching (9 parallel requests) + derived fields
│   ├── calcTUP.ts           # Core TUP payback algorithm
│   ├── lifecycle.ts         # Damodaran-inspired lifecycle stage classifier
│   ├── vdr.ts               # Variable Decay Rate engine
│   ├── constants.ts         # Thresholds, ADR table, FX fallbacks, verdict metadata
│   ├── types.ts             # All shared TypeScript interfaces
│   ├── theme.ts             # Color palette and design tokens
│   ├── utils.ts             # Number formatting helpers
│   └── devData.ts           # Hardcoded AAPL data for local dev (no API key needed)
├── components/              # Folder-per-component structure
│   ├── Backtesting/          # Past verdicts and how they turned out
│   ├── CompanyScorecard/     # Business lifecycle chart
│   ├── DataSections/         # Financial data display sections
│   │   ├── EnterpriseValue/
│   │   ├── GrowthAssumptions/
│   │   ├── TechnicalValidation/
│   │   └── YearByYearBreakdown/
│   ├── DiceFilterBar/        # Random stock filter controls + SectorDropdown
│   ├── Home/                 # Front of the machine and the paytable
│   ├── Machine/              # Cabinet, glass, reels, lever, pixel icons, layout hook
│   ├── Marquee/              # Search and header keys
│   ├── MethodologyPage/      # The manual, in pages
│   ├── Metrics/              # Metric wheel and guru scores
│   ├── ReelUnit/             # Reels with the lever and odds key
│   ├── Results/              # Tabs and pages for one company
│   ├── RollMessages/         # Random stock progress, matches and errors
│   ├── Table/                # Year-by-year EPS compounding breakdown
│   ├── TickerSearch/         # Typeahead ticker search + SearchDropdown
│   ├── VerdictCard/          # Verdict plate and payout panel
│   └── primitives/           # Shared UI primitives

server/
├── index.js                  # Express entry point (EC2, port 3001)
├── routes.js                 # Route handlers (/fmp, /search, /industry-growth)
├── middleware.js             # Express middleware (CORS, logging, error handling)
├── lib/
│   ├── cache.js              # Response caching layer
│   └── fmp.js                # FMP API client (key injection, request helpers)
├── nginx.conf                # Production Nginx config
└── nginx-dev.conf            # Dev Nginx config
```

Each component folder contains `ComponentName.tsx`, `ComponentName.types.ts`, and an `index.ts` barrel export. Some components include additional helpers (e.g., `*.helpers.ts`) or sub-components.

### Data Pipeline

When a ticker is entered, `lookupTicker()` fires 9 parallel requests through the proxy:

| # | Endpoint | Purpose |
|---|----------|---------|
| 1 | `profile` | Company name, sector, market cap |
| 2 | `quote` | Live price, TTM EPS, shares, 200-SMA, dividend yield |
| 3 | `balance-sheet-statement` | Debt, cash (2 years) |
| 4 | `income-statement` | Revenue, net income (10 years) |
| 5 | `financial-growth` | Historical EPS growth (10 years) |
| 6 | `analyst-estimates` | Forward EPS & revenue estimates |
| 7 | `key-metrics-ttm` | PEG ratio, dividend yield fallback |
| 8 | `dividends` | Forward dividend yield (4-tier waterfall) |
| 9 | `discounted-cash-flow` | DCF intrinsic value |

Every amount is shown in the currency the stock trades in (`src/lib/currency.ts`). Company accounts and analyst estimates are converted from the statement's own `reportedCurrency` at the live rate, and prices quoted in pence, South African cents or agorot are scaled to pounds, rand or shekels. Past years use today's rate too, so growth rates aren't distorted by exchange-rate moves.

The fetched data populates `InputState`, which feeds into `calcTUP(inp, mode)`. The result is derived via `useMemo` and recalculates on every input change — no manual "calculate" button needed.

---

## Methodology

### 01. Adjusted Share Price (Enterprise Value Per Share)

Before comparing earnings against the stock price, TUP adjusts for the company's balance sheet. Debt is added because it represents obligations that must be serviced before shareholders see returns, while cash is subtracted because it's already owned by shareholders. The result is the enterprise value per share — the true cost an investor is paying for the business.

```
Adjusted Price = (Market Cap + Total Debt − Cash) / Shares Outstanding
```

- **Market Cap** — Current share price × total shares outstanding
- **Total Debt** — All short-term and long-term borrowings on the balance sheet
- **Cash** — Cash and cash equivalents (liquid assets immediately available)
- **Shares** — Current shares outstanding, from market cap ÷ share price

**Why not just use the stock price?** Two companies trading at $100/share may have very different enterprise values. A company with $50B in debt is far more expensive to "own" than one with $50B in cash — even if their market caps are identical. The adjusted price captures this difference.

**Banks and other financial companies:** For companies in the Financial Services sector, debt and cash are left out, so the adjusted price equals the share price. Their balance sheets hold customers' money and funding for loans, not spare cash or ordinary debt.

---

### 02. Historical EPS Growth (Endpoint CAGR with Anchor Shifting)

Derived from diluted EPS on the income statement (net income ÷ shares). TUP uses a three-tier cascade to compute both 5-year and 10-year historical growth rates, handling extreme values at each level.

**Tier 1 — Endpoint CAGR:**

```
CAGR = [(EPS_end / EPS_start)^(1/n) − 1] × 100
```

Uses only the start and end EPS values — naturally smooths over mid-period spikes and collapses because intermediate years don't affect the result. Only valid when both endpoints are positive and the resulting rate is ≤ ±100%.

**Tier 2 — Anchor Shifting:**

When the full-window CAGR exceeds ±100% (typically because the start-year EPS is near-zero after a bad year) or is undefined (negative start EPS), TUP walks the start year inward toward the present, looking for the nearest positive-EPS anchor that yields a CAGR ≤ ±100%. A minimum of 2 compounding periods is required.

**Tier 3 — Winsorized Median (Final Fallback):**

When no positive anchor produces a reasonable CAGR — common for turnaround companies with mostly negative historical EPS — TUP falls back to the median of year-over-year EPS growth rates, with each rate winsorized (clamped) to ±100%. Extreme years still contribute directional drag without dominating the result.

```
YoY_i = clamp((EPS_i − EPS_i-1) / |EPS_i-1|, −1, +1)
Fallback = median(YoY_1, …, YoY_n) × 100
```

- **EPS_end** — Most recent fiscal year diluted EPS
- **EPS_start** — Farthest available year, or nearest positive-EPS anchor after shifting
- **n** — Number of years between the chosen anchor and the most recent year

**Why anchor shifting?** A company like APP with EPS going from $0.10 (near-zero after a bad year) to $6.67 in 5 years produces a raw CAGR of 131% — massively inflated by the low-base anchor. Shifting to the nearest reasonable anchor ($0.45, 4 years back) yields 96% — still high, but grounded in a meaningful starting point. For turnaround companies like HIMS where most historical EPS is negative, the winsorized median captures directional momentum without the distortion.

**±100% CAGR threshold:** A 100% CAGR means EPS doubled every year for the entire window — almost always an artifact of a near-zero starting EPS rather than sustainable growth. Growth that is high but real is held to 30% after the first year in Step 05.

---

### 03. Analyst Forward Growth (Consensus Estimate)

The consensus view of professional researchers covering the stock — typically the estimated EPS growth for the next fiscal year or a 2-year annualized projection. This is blended with the historical CAGR to produce the final growth rate used in the payback calculation.

**Primary (Estimate-to-Estimate):**

```
Analyst Growth = (EPS_T+1 − EPS_T) / EPS_T
```

Where EPS_T is the current fiscal year estimate and EPS_T+1 is the next fiscal year estimate. Both come from the same analyst data source, ensuring a consistent accounting basis. A year counts as current until the company has reported it. Growth is held between −100% and +100% a year.

**Revenue Fallback:** If analyst EPS estimates are unavailable, or start from a loss, TUP falls back to analyst revenue estimates using the same CAGR formula. If no estimates are available at all, the analyst growth defaults to 80% of the historical CAGR. When the EPS base itself is a loss, historical growth is used throughout. The price graph draws no projection from forecasts that start or end in a loss.

#### Forward Growth Components: Y1, Y2, and Terminal Rate

When analyst estimates are available for multiple years, TUP derives two distinct forward growth rates that feed into the year-by-year payback table, and one for the price graph. This produces a more realistic trajectory than applying a single flat rate — growth typically decelerates as a company scales.

**Y1 Growth** — `(EPS_T+1 / EPS_T) − 1`:
Growth from the current fiscal year estimate to the next fiscal year estimate. Both values come from analyst consensus (same accounting basis), avoiding GAAP vs adjusted EPS mismatches that would inflate the rate.

**Y2 Growth** — `(EPS_T+2 / EPS_T+1) − 1`:
Growth from the next fiscal year to the year after. This often differs meaningfully from Y1 — a company accelerating out of a down cycle may show Y2 > Y1, while a maturing company typically shows Y2 < Y1.

**Forward CAGR** — `(EPS_T+2 / EPS_T)^(1/2) − 1`:
The yearly growth rate over the two forecast years. The price graph starts its projections from it.

**Bear / Base / Bull Scenarios:** Analyst estimates include low, average, and high EPS projections. TUP precomputes all three scenarios at fetch time — the bear case uses `epsLow`, base uses `epsAvg`, and bull uses `epsHigh`. Toggling between them swaps the Y1, Y2, and CAGR values, which flows through the entire payback calculation automatically.

**Why blend historical + analyst?** Historical growth shows what the company has actually achieved; analyst estimates show what the market expects going forward. Averaging the two tempers over-optimistic projections while still capturing forward momentum — especially useful for companies entering a new growth phase.

---

### 04. Dividend Yield (Total Return Component)

TUP assumes you reinvest dividends. Each payment buys more shares, so your share of the company's earnings grows by the dividend yield on top of EPS growth. A buyback does the same thing through a smaller share count, and that is already in EPS growth, so adding the yield treats companies that pay dividends and companies that buy back shares alike. If you spend your dividends instead, payback takes longer than shown.

The yield uses the company's regular payments at their current rate. Special dividends are left out, a payment that jumps to more than three times the last two, measured by the year, counts once it has been repeated, and uneven half-yearly payments are added together. If the next payment is long overdue, the dividend is treated as stopped and the yield is 0%.

```
Dividend Yield = A Year of Regular Dividends / Current Price × 100
```

**Why add it post-blend?** Averaging the yield in with the two growth rates would dilute the signal from historical and analyst EPS estimates. Adding it afterward preserves the integrity of the growth analysis while correctly boosting the total compounding rate. A company that grows EPS at 17% and pays a 5% dividend is genuinely compounding at 22% for a holder who reinvests dividends.

---

### 05. TUP Combined Growth Rate (Blended Assumption)

Average the two inputs to produce a blended growth rate. If the company pays a dividend, its yield is added on top, on the assumption that dividends are reinvested.

```
Blended Growth = (Historical CAGR + Analyst Forward) / 2
Total Compounding Rate = Blended Growth + Dividend Yield
```

**Example — Dividend-Paying Company (e.g. NVO):**
- Historical CAGR (10 yr): 20%
- Analyst Forward Estimate: 15%
- Blended Growth: 17.5%
- Dividend Yield: 4.9%
- **Total Compounding Rate: 22.4%**

The 22.4% Total Compounding Rate is applied year-over-year to project EPS until the cumulative sum equals the Adjusted Price. The dividend yield is added after the average — not inside it — so it doesn't distort the EPS growth signal.

#### Limit on Very Fast Growth

Hardly any company keeps growing earnings very fast: in a study of US companies from 1951 to 1998, only about one in ten grew earnings per share by more than 30% a year for five years ([Chan, Karceski and Lakonishok, 2003](https://www.nber.org/papers/w8282)). So the first year's growth counts in full, and after that no more than 30% a year is carried forward, following the fade models below. Dividend yield isn't limited, and earnings growth of 30% or less isn't affected.

```
G(1) = G + Dividend_Yield
G(n) = Fade( min(G, 30%) + Dividend_Yield )
```

A High Growth company starting at 60% grows 60%, 30%, 30%, 25%, 20%, 15% over its first six years. It is one rule for every company, so it is too strict for the few that keep growing faster, and it can't tell when earnings are at a cyclical peak. When it applies, a footnote under the year-by-year breakdown shows what payback would be without it.

#### Lifecycle Fade with Variable Decay Rate

As an alternative to the default Fixed Friction model (a flat 5 points a year after the hold period), TUP offers a Lifecycle Fade model with a Variable Decay Rate (VDR) that scales with the initial growth rate. Here G is the part of growth that lasts: up to 30%, plus any dividend yield.

The company is classified into one of six lifecycle stages using a multi-factor approach inspired by Damodaran's corporate lifecycle framework. Rather than relying on revenue growth alone, classification considers revenue growth (3-year CAGR), profitability, operating margin level, and capital return policy (dividend yield as a maturity signal).

Earlier-stage companies get longer hold periods because their high growth rates are expected to persist — a start-up reinvesting heavily has years of runway ahead, while a mature company's growth is already near its ceiling.

| Stage | Criteria | Hold Period |
|-------|----------|-------------|
| Start-Up | Unprofitable, low/moderate revenue growth, no maturity signals | 7 years |
| Young Growth | Revenue growth > 20% (unprofitable) or > 25% with thin margins | 5 years |
| High Growth | Profitable, revenue growth > 15% | 3 years |
| Mature Growth | Profitable, revenue growth 5–15% | 5 years |
| Mature Stable | Profitable, revenue growth 0–5%, or mature company in downturn | 3 years |
| Decline | Revenue declining (< −5%), or mildly declining without maturity signals | 3 years |

During the **Hold Period**, G is maintained at full strength. After the hold period expires, the rate decays annually using a Variable Decay Rate that scales with the initial growth and is adjusted by multi-factor modifiers:

**Base Variable Decay Rate:**

```
VDR_base = max( 2%, G_initial × VDR_Factor )
```

**VDR Factor (tiered):**

```
G ≥ 20% → 15%  |  <20% → 10%
```

**Multi-Factor Adjusted VDR:**

```
VDR = VDR_base × Margin_Mod × Profitability_Mod
```

**Lifecycle Fade Formula:**

```
G(n) = max( G_initial − (n − HoldPeriod) × VDR, Dynamic_Floor )
```

#### Multi-Factor Modifiers

The base VDR is adjusted by additional signals that capture the quality and sustainability of growth:

| Modifier | Condition | Effect |
|----------|-----------|--------|
| Margin | Op. Margin ≥ 20% | 0.8× (slower decay) |
| Margin | Op. Margin 10–20% | 1.0× (neutral) |
| Margin | Op. Margin 5–10% | 1.1× (faster decay) |
| Margin | Op. Margin < 5% | 1.2× (faster decay) |
| Profit | TTM EPS ≤ 0 | 1.25× (speculative) |
| Profit | TTM EPS > 0 | 1.0× (neutral) |
| Floor | Div Yield > 5% | The yield |
| Floor | Div Yield ≤ 5% | 5% base floor |

**Why these modifiers?** The lifecycle stage and initial growth magnitude capture the broad trajectory, but they miss qualitative differences between companies at the same stage. A "Mature Growth" company with 30% operating margins (wide moat) should decay slower than one with 4% margins (commodity business). Similarly, unprofitable companies with speculative growth estimates should fade faster, and dividend payers deserve a higher growth floor because their total shareholder return includes cash distributions that persist even as EPS growth slows.

**Example A — Pre-Profit Start-Up** (70% initial, Start-Up, 3% margin, EPS < 0):
- Base VDR: max(2%, 30% × 15%) = 4.5%
- Margin modifier: 3% margin → 1.2×
- Profitability modifier: EPS ≤ 0 → 1.25×
- Adjusted VDR: 4.5% × 1.2 × 1.25 = 6.75%
- Floor: 5% (no dividend)
- Year 1: 70% → Years 2–7 (hold): 30% → Year 8: 23.25% → Year 9: 16.5% → Year 10: 9.75% → **Year 11+: 5% floor**

**Example B — Young Growth Company** (35% initial, Young Growth, 25% margin):
- Base VDR: max(2%, 30% × 15%) = 4.5%
- Margin modifier: 25% margin → 0.8×
- Adjusted VDR: 4.5% × 0.8 = 3.6%
- Floor: 5% (no dividend)
- Year 1: 35% → Years 2–5 (hold): 30% → Year 6: 26.4% → Year 11: 8.4% → **Year 12+: 5% floor**

**Example C — Mature Dividend Blue-Chip** (12% initial, Mature Growth, 30% margin, 3% yield):
- Base VDR: max(2%, 12% × 10%) = 2%
- Margin modifier: 30% margin → 0.8×
- Adjusted VDR: max(2%, 2% × 0.8) = 2%
- Dynamic Floor: max(5%, 3% yield) = 5%
- Years 1–5 (hold): 12% → Year 6: 10% → Year 7: 8% → Year 8: 6% → **Year 9+: 5% floor**

#### Key Guardrails

1. **Dividend Yield Adder** — The yield is added post-blend, not averaged in. A 4.9% yield on a 17.5% grower produces 22.4% total compounding, not a misleadingly inflated 18% average.

2. **Dynamic Floor** — The VDR decay floor is the greater of 5% (GDP + inflation) and the dividend yield. A 6% dividend payer floors at 6%, reflecting that even as EPS growth stalls, the total return to shareholders includes persistent cash distributions.

3. **Margin & Profitability Modifiers** — All modifiers default to neutral (1.0×) when data is unavailable. This ensures the VDR gracefully degrades to the base single-factor model rather than producing distorted results for companies with missing data.

4. **Shrinking Earnings** — When the growth rate is negative, earnings shrink by that rate every year and payback is still calculated. If they never add up to the price within 30 years, payback shows as 30+.

5. **Consistency Check** — If historical growth is 50% but analysts expect 5%, the business model may be broken or the industry is maturing rapidly. In these cases, lean more heavily on the lower number.

---

### 06. Verdict

TUP answers one question: *at this price, how long before the company earns back what you paid?* The payback period determines the verdict:

| Verdict | Condition |
|---------|-----------|
| **Strong Buy** | ≤ 7 years |
| **Buy** | ≤ 10 years |
| **Hold** | ≤ 15 years |
| **Avoid** | > 15 years or falling knife |
| **Patient Buy** | Buy-zone but below 200-day SMA |

**Falling knife logic:** If the stock price is below the 200-day simple moving average while otherwise in buy territory, the verdict is downgraded to "Patient Buy" — a signal to wait for price to recover above the long-term trend before entering a position.

Additional context is shown alongside the verdict: Peter Lynch PEG score, DCF delta, Altman Z-Score, Piotroski F-Score, earnings surprise history, and cash flow trends.

---

### 07. Roll the TUP Dice (Random Stock Discovery)

The Roll Dice feature selects a random publicly traded stock, fetches its financial data, and runs the TUP calculation automatically. It draws from every actively traded company on the NYSE, NASDAQ, and AMEX — roughly 5,500 — filtering out ETFs, funds, and preferred shares.

Each roll checks up to 15 unchecked companies in random order and stops at the first one whose TUP payback is in your selected range (5–17 years when no range is selected). Companies without a valid payback are skipped. The dice remember what they have checked for a day and what they have shown you for a week, so they don't repeat a stock and the next roll continues where the last one stopped.

When a roll finds nothing, you can keep looking or tap a suggestion that widens one of your filters. Filters are never loosened on their own.

**Filter Settings:** Click the settings icon next to the Roll Dice button to reveal the filter bar. Filters narrow the random pool so you can target specific types of companies:

- **Market Cap** — Micro (<$300M), Small ($300M–$2B), Mid ($2B–$10B), or Large (>$10B)
- **Exchange** — NYSE (includes AMEX), NASDAQ, LSE (UK companies in London), or TSX (Canadian companies in Toronto, includes TSXV)
- **Sector** — Filter by GICS sector (Technology, Healthcare, Financial Services, etc.)
- **ETF** — Pick a fund from the list to draw only from the companies in its index. The other filters still apply on top. The list covers VTI (approximated as every US company on the three US exchanges plus the S&P 500), SPY, QQQ, DIA, and the 11 S&P 500 sector funds (approximate, because the data provider sorts some companies into different sectors than the real funds do). Other ETFs aren't offered because the data plan includes index members but not fund holdings.

---

## Running Locally

**Prerequisites:** Node.js 20+, an FMP API key ([free tier](https://financialmodelingprep.com/developer/docs/))

```bash
# Install dependencies
npm install
cd server && npm install && cd ..

# Start the proxy (terminal 1)
FMP_API_KEY=your_key_here node server/index.js

# Start the dev server (terminal 2)
npm run dev
```

The Vite dev server proxies `/api/*` to `localhost:3001` automatically.

---

## Disclaimer

For educational purposes only. Not financial advice. Data provided by [Financial Modeling Prep](https://financialmodelingprep.com).
