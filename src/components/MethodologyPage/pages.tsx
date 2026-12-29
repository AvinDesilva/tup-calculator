import type { ReactNode } from "react";
import { STAGE_META } from "../../lib/constants.ts";
import { C } from "../../lib/theme.ts";
import { CalloutBlock, Entries, Example, FormulaBlock, ManualTable, SubHead, Terms } from "./blocks.tsx";

export interface ManualPage {
  id: string;
  /** Step of the calculation, blank for the overview. Long steps span several pages. */
  n: string;
  title: string;
  sub: string;
  content: ReactNode;
}

export const MANUAL_PAGES: ManualPage[] = [
  {
    id: "overview", n: "", title: "Overview", sub: "How payback is worked out",
    content: (
      <>
        <p className="prose">
          TUP (Time Until Payback) measures how many years of a company's earnings it takes to
          recover what you paid for the stock. It starts with the <strong>blended
          EPS</strong> (average of trailing and forward estimates) as the base, compounds it year over year
          using a growth rate that <strong>decays dynamically</strong> based on the
          company's lifecycle stage, and counts until the cumulative total equals the adjusted price — if
          payback arrives in under{" "}
          <strong>10 years</strong>, the stock is a buy.
        </p>
      </>
    ),
  },
  {
    id: "adjusted-price", n: "01", title: "Adjusted Share Price", sub: "Enterprise Value Per Share",
    content: (
      <>
        <p className="prose">
          Before comparing earnings against the stock price, TUP adjusts for the company's balance sheet.
          Debt is added because it represents obligations that must be serviced before shareholders see returns,
          while cash is subtracted because it's already owned by shareholders. The result is the enterprise
          value per share — the true cost an investor is paying for the business.
        </p>
        <FormulaBlock label="Formula">
          Adjusted Price = (Market Cap + Total Debt − Cash) / Shares Outstanding
        </FormulaBlock>
        <Terms rows={[
            ["Market Cap", "Current share price × total shares outstanding"],
            ["Total Debt", "All short-term and long-term borrowings on the balance sheet"],
            ["Cash", "Cash and cash equivalents (liquid assets immediately available)"],
            ["Shares", "Current shares outstanding, from market cap ÷ share price"],
        ]} />
        <CalloutBlock label="Why Not Just Use the Stock Price?">
          Two companies trading at $100/share may have very different enterprise values. A company
          with $50B in debt is far more expensive to "own" than one with $50B in cash — even if
          their market caps are identical. The adjusted price captures this difference.
        </CalloutBlock>
        <CalloutBlock label="Banks and Other Financial Companies">
          For companies in the Financial Services sector, debt and cash are left out, so the adjusted
          price equals the share price. Their balance sheets hold customers' money and funding for
          loans, not spare cash or ordinary debt.
        </CalloutBlock>
        <CalloutBlock label="Stocks Listed Outside the US">
          Every figure is shown in the currency the stock trades in. If a company reports in another
          currency, its accounts and analyst estimates are converted at today's exchange rate first.
          London prices, quoted in pence, are shown in pounds.
        </CalloutBlock>
      </>
    ),
  },
  {
    id: "historical-growth", n: "02", title: "Historical EPS Growth", sub: "Endpoint CAGR with Anchor Shifting",
    content: (
      <>
        <p className="prose">
          Derived from diluted EPS on the income statement (net income ÷ shares). TUP uses a{" "}
          <strong>three-tier cascade</strong> to compute both
          5-year and 10-year historical growth rates, handling extreme values at each level.
        </p>

        <SubHead>Tier 1 — Endpoint CAGR</SubHead>
        <FormulaBlock>
          CAGR = [(EPS<sub>end</sub> / EPS<sub>start</sub>)<sup>1/n</sup> − 1] × 100
        </FormulaBlock>
        <p className="prose">
          Uses only the start and end EPS values — naturally smooths over mid-period spikes and
          collapses because intermediate years don&apos;t affect the result. Only valid when both
          endpoints are positive and the resulting rate is ≤ ±100%.
        </p>

        <SubHead>Tier 2 — Anchor Shifting</SubHead>
        <p className="prose">
          When the full-window CAGR exceeds ±100% (typically because the start-year EPS is near-zero
          after a bad year) or is undefined (negative start EPS), TUP walks the start year inward
          toward the present, looking for the nearest positive-EPS anchor that yields a CAGR ≤ ±100%.
          A minimum of 2 compounding periods is required.
        </p>

        <SubHead>Tier 3 — Winsorized Median (Final Fallback)</SubHead>
        <p className="prose">
          When no positive anchor produces a reasonable CAGR — common for turnaround companies with
          mostly negative historical EPS — TUP falls back to the median of year-over-year EPS growth
          rates, with each rate <strong>winsorized to ±100%</strong> (i.e. clamped
          so that no single year-over-year change exceeds +100% or falls below −100%).
          Extreme years (turnarounds, collapses, low-base spikes) still contribute directional drag
          without dominating the result.
        </p>
        <FormulaBlock>
          YoY<sub>i</sub> = clamp((EPS<sub>i</sub> − EPS<sub>i−1</sub>) / |EPS<sub>i−1</sub>|, −1, +1)<br />
          Fallback = median(YoY<sub>1</sub>, …, YoY<sub>n</sub>) × 100
        </FormulaBlock>

        <Terms rows={[
            ["EPS_end",   "Most recent fiscal year diluted EPS"],
            ["EPS_start", "Farthest available year, or nearest positive-EPS anchor after shifting"],
            ["n",         "Number of years between the chosen anchor and the most recent year"],
        ]} />

        <CalloutBlock label="Why Anchor Shifting?">
          A company like APP with EPS going from $0.10 (near-zero after a bad year) to $6.67 in 5 years
          produces a raw CAGR of 131% — massively inflated by the low-base anchor, not reflective of
          sustainable growth. Shifting the anchor to the nearest reasonable year ($0.45, 4 years back)
          yields 96% — still high, but grounded in a meaningful starting point. For turnaround companies
          like HIMS where most historical EPS is negative, no anchor works at all, so the winsorized
          median captures directional momentum without the distortion.
        </CalloutBlock>

        <CalloutBlock label="±100% CAGR Threshold">
          A 100% CAGR means EPS doubled every year for the entire window — almost always an artifact of
          a near-zero starting EPS rather than sustainable growth. Growth that is high but real is
          held to 30% after the first year in Step 05.
        </CalloutBlock>
      </>
    ),
  },
  {
    id: "analyst-growth", n: "03", title: "Analyst Forward Growth (2yr)", sub: "Consensus Estimate",
    content: (
      <>
        <p className="prose">
          The consensus view of professional researchers covering the stock — typically the estimated EPS
          growth for the next fiscal year or a 2-year annualized projection. This is blended with the
          historical CAGR to produce the final growth rate used in the payback calculation.
        </p>
        <FormulaBlock label="Primary (Estimate-to-Estimate)">
          Analyst Growth = (EPS<sub>T+1</sub> − EPS<sub>T</sub>) / EPS<sub>T</sub>
        </FormulaBlock>
        <p className="fine">
          Where EPS<sub>T</sub> is the current fiscal year estimate and EPS<sub>T+1</sub> is the next fiscal year estimate.
          Both come from the same analyst data source, ensuring a consistent accounting basis.
          A year counts as current until the company has reported it. Growth is held
          between −100% and +100% a year.
        </p>
        <CalloutBlock label="Revenue Fallback">
          If analyst EPS estimates are unavailable, or start from a loss, TUP falls back to
          analyst <em>revenue</em> estimates using the same CAGR formula. If no estimates are available
          at all, the analyst growth defaults to 80% of the historical CAGR. When the EPS base itself
          is a loss, historical growth is used throughout. The price graph draws no projection from
          forecasts that start or end in a loss.
        </CalloutBlock>
      </>
    ),
  },
  {
    id: "forward-growth", n: "03", title: "Y1, Y2 and Terminal Rate", sub: "Forward Growth Components",
    content: (
      <>
        <p className="prose">
          When analyst estimates are available for two years, TUP derives two distinct forward growth
          rates that feed into the year-by-year payback table. This produces a more realistic trajectory than
          applying a single flat rate — growth typically decelerates as a company scales.
        </p>

        <FormulaBlock label="Y1 Growth — (EPS_T+1 / EPS_T) − 1">
          G1 = (EPS<sub>T+1</sub> − EPS<sub>T</sub>) / EPS<sub>T</sub>
        </FormulaBlock>
        <p className="fine">
          Growth from the current fiscal year estimate to the next fiscal year estimate.
          Both values come from analyst consensus (same accounting basis), avoiding GAAP vs adjusted
          EPS mismatches that would inflate the rate.
        </p>

        <FormulaBlock label="Y2 Growth — (EPS_T+2 / EPS_T+1) − 1">
          G2 = (EPS<sub>T+2</sub> − EPS<sub>T+1</sub>) / EPS<sub>T+1</sub>
        </FormulaBlock>
        <p className="fine">
          Growth from the next fiscal year to the year after. This often differs meaningfully from
          G1 — a company accelerating out of a down cycle may show G2 &gt; G1, while a maturing
          company typically shows G2 &lt; G1. Requires a third year of estimates.
        </p>

        <FormulaBlock label="Forward Compound CAGR">
          FC = &#x221A;&#x202F;((1 + G1) × (1 + G2)) − 1
        </FormulaBlock>
        <p className="fine">
          The geometric mean of Y1 and Y2 growth rates — the annualized compounding rate implied by
          the two analyst estimates. This captures the deceleration (or acceleration) trajectory
          between years without depending on absolute EPS levels. When only one year of estimates
          exists, G2 = G1 and FC = G1.
        </p>

        <CalloutBlock label="Bear / Base / Bull Scenarios">
          Analyst estimates include low, average, and high EPS projections. TUP precomputes all three
          scenarios at fetch time — the <strong style={{ color: C.bad }}>bear</strong> case uses{" "}
          <span>epsLow</span>,{" "}
          <strong>base</strong> uses{" "}
          <span>epsAvg</span>, and{" "}
          <strong style={{ color: C.good }}>bull</strong> uses{" "}
          <span>epsHigh</span>. Toggling between them swaps
          the Y1 and Y2 values, which flows through the entire payback calculation automatically.
        </CalloutBlock>

        <CalloutBlock label="Why Two-Stage Blending?">
          Historical growth shows what the company has actually achieved; analyst Y1 anchors that history
          to the near-term outlook. The Forward Compound CAGR then captures the compounding trajectory
          between Y1 and Y2 — whether growth is accelerating or decelerating. Blending these two signals
          tempers over-optimistic projections while preserving momentum, especially for companies entering
          a new growth phase or cycling out of a down year.
        </CalloutBlock>
      </>
    ),
  },
  {
    id: "dividend-yield", n: "04", title: "Dividend Yield", sub: "Total Return Component",
    content: (
      <>
        <p className="prose">
          TUP assumes you reinvest dividends. Each payment buys more shares, so your share of the
          company&apos;s earnings grows by the dividend yield on top of EPS growth. A buyback does the
          same thing through a smaller share count, and that is already in EPS growth, so adding the
          yield treats companies that pay dividends and companies that buy back shares alike. If you
          spend your dividends instead, payback takes longer than shown.
        </p>
        <FormulaBlock label="Formula">
          Dividend Yield = A Year of Regular Dividends / Current Price × 100
        </FormulaBlock>
        <CalloutBlock label="Why Add It Post-Blend?">
          Averaging the yield in with the two growth rates would dilute the signal from historical
          and analyst EPS estimates. Adding it afterward preserves the integrity of the growth
          analysis while correctly boosting the total compounding rate. A company that grows EPS
          at 17% and pays a 5% dividend is genuinely compounding at 22% for a holder who
          reinvests dividends.
        </CalloutBlock>
        <CalloutBlock label="Auto-Populated">
          When you fetch a ticker, the yield comes from the company&apos;s recent payments at their
          current rate. Special dividends are left out, a payment that jumps to more than three times
          the last two, measured by the year, counts once it has been repeated, and uneven half-yearly payments are added
          together. If the next payment is long overdue, the dividend is treated as stopped and the
          yield is 0%.
        </CalloutBlock>
      </>
    ),
  },
  {
    id: "combined-growth", n: "05", title: "TUP Combined Growth Rate", sub: "Blended Assumption",
    content: (
      <>
        <p className="prose">
          TUP uses a two-stage blend for the terminal rate (Y3+). First, the historical CAGR is
          anchored to the Y1 forward outlook to produce a Historical Blended rate. Then the geometric
          mean of Y1 and Y2 captures the compounding trajectory as a Forward Compound rate. The
          terminal rate is the average of these two, with dividend yield added on top.
        </p>
        <FormulaBlock label="Formula">
          Historical Blended = (Historical CAGR + Analyst Y1) / 2<br />
          Forward Compound = &#x221A;&#x202F;((1 + Y1) × (1 + Y2)) − 1<br />
          Terminal Rate = (Historical Blended + Forward Compound) / 2 + Dividend Yield
        </FormulaBlock>

        <Example title={<>Example — Dividend-Paying Company (e.g. NVO)</>} rows={[
            ["Historical CAGR (10 yr)", "20%"],
            ["Analyst Y1", "15%"],
            ["Analyst Y2", "12%"],
            ["Historical Blended", "17.5%"],
            ["Forward Compound", "13.49%"],
            ["Terminal Growth", "15.50%"],
            ["Dividend Yield", "4.9%"],
            ["Total Compounding Rate", "20.40%"],
        ]}>
          <p className="prose">
              Historical Blended = (20 + 15) / 2 = 17.5%. Forward Compound = √(1.15 × 1.12) − 1 = 13.49%.
              Terminal Rate = (17.5 + 13.49) / 2 = 15.50%. Adding the 4.9% dividend yield gives
              20.40% total compounding. The dividend is added <em>after</em> the blend — not inside it —
              so it doesn't distort the EPS growth signal.
            </p>
        </Example>
      </>
    ),
  },
  {
    id: "growth-limit", n: "05", title: "Limit on Very Fast Growth", sub: "No More Than 30% After Year One",
    content: (
      <>
        <p className="prose">
          Hardly any company keeps growing earnings very fast. In a study of US companies from 1951 to
          1998, only about one in ten grew earnings per share by more than 30% a year for five years. So
          TUP counts the first year&apos;s growth in full, and after that carries forward{" "}
          <strong>no more than 30% a year</strong>, which then follows the fade
          models below. Dividend yield isn&apos;t limited, and earnings growth of 30% or less isn&apos;t affected.
        </p>
        <FormulaBlock label="Growth in Year n">
          G(1) = G + Dividend_Yield<br />
          G(n) = Fade( min(G, 30%) + Dividend_Yield )
        </FormulaBlock>
        <CalloutBlock label="Example — 60% Growth, High Growth Stage">
          Growth runs 60%, 30%, 30%, 25%, 20%, 15% over the first six years. Source: Chan, Karceski and
          Lakonishok, &ldquo;The Level and Persistence of Growth Rates&rdquo; (2003).
        </CalloutBlock>
        <CalloutBlock label="What This Limit Can't Do">
          It is one rule for every company, based on how companies have grown in the past. It will be too
          strict for the few that keep growing faster, and too generous for most of the others: nine in
          ten don&apos;t reach 30% for five years. It also can&apos;t tell when earnings are at a cyclical
          peak. When the limit applies, a footnote under the year-by-year breakdown shows what payback would be without it.
        </CalloutBlock>
      </>
    ),
  },
  {
    id: "fixed-friction", n: "05", title: "Fixed Friction (FF)", sub: "Default Decay Model",
    content: (
      <>
        <p className="prose">
          The <strong>Fixed Friction</strong> model applies a flat
          <strong> 5 percentage-point annual deduction</strong> from the blended CAGR
          after the lifecycle-stage hold period. The decay floor is the <strong>3%
          risk-free rate</strong> plus the company&apos;s dividend yield — ensuring that even as growth fades,
          the total return never drops below what a Treasury bond plus dividends would provide.
        </p>

        <FormulaBlock label="Fixed Friction Decay">
          G(n) = max( G<sub>initial</sub> − (n − HoldPeriod) × 5%, &nbsp;3% + Dividend_Yield )
        </FormulaBlock>

        <p className="prose">
          FF uses the same lifecycle hold periods as VDR (Start-Up: 7yr, Young Growth: 5yr, etc.),
          but strips away the margin, profitability, and growth-magnitude modifiers. This makes the
          decay predictable and uniform — every company loses exactly 5pp/yr of growth after its hold
          period, regardless of moat or margin quality.
        </p>

        <Example title={<>FF Example — High Growth Company (20% initial, High Growth, 2% yield)</>} rows={[
            ["Floor", "3% + 2% = 5%"],
            ["Years 1–3 (hold)", "20%"],
            ["Year 4", "20% − 5% = 15%"],
            ["Year 5", "15% − 5% = 10%"],
            ["Year 6", "10% − 5% = 5%"],
            ["Year 7+", "5% floor (RF + dividend)"],
        ]} />

        <CalloutBlock label="When to Use FF vs VDR">
          FF is toggled on by default because it is the more conservative model — it assumes no company
          deserves a slower decay, regardless of margins or moat. Use VDR when you want the decay rate
          to reflect the company&apos;s financial quality (wide-moat blue chips decay slower, speculative
          names decay faster). Use FF when you prefer a uniform, worst-case fade that makes fewer assumptions.
        </CalloutBlock>
      </>
    ),
  },
  {
    id: "lifecycle-fade", n: "05", title: "Lifecycle Fade", sub: "Variable Decay Rate (VDR)",
    content: (
      <>
        <p className="prose">
          As an alternative to Fixed Friction, TUP offers a <strong>Lifecycle Fade</strong> model
          with a <strong>Variable Decay Rate (VDR)</strong> that scales
          with the initial growth rate. Here G is the part of growth that lasts: up to 30%, plus any dividend yield.
        </p>
        <p className="prose">
          The company is classified into one of six lifecycle stages using a multi-factor approach
          inspired by <strong>Damodaran&apos;s corporate lifecycle framework</strong>.
          Rather than relying on revenue growth alone, classification considers revenue growth (3-year CAGR),
          profitability, operating margin level, and capital return policy (dividend yield as a maturity signal).
        </p>
        <p className="prose">
          Earlier-stage companies get longer hold periods because their high growth rates are expected to persist — a start-up
          reinvesting heavily has years of runway ahead, while a mature company&apos;s growth is already near its ceiling.
        </p>
        <ManualTable caption="Lifecycle stages" head={["Stage", "Criteria", "Hold Period"]} rows={[
            ["Start-Up",       "Unprofitable, low/moderate revenue growth, no maturity signals",  "7 years", C.accent],
            ["Young Growth",   "Revenue growth > 20% (unprofitable) or > 25% with thin margins",  "5 years", STAGE_META.young_growth.color],
            ["High Growth",    "Profitable, revenue growth > 15%",        "3 years", C.good],
            ["Mature Growth",  "Profitable, revenue growth 5–15%",        "5 years", C.accentAlt],
            ["Mature Stable",  "Profitable, revenue growth 0–5%, or mature company in downturn",  "3 years", "#6aa9ee"],
            ["Decline",        "Revenue declining (< −5%), or mildly declining without maturity signals",  "3 years", C.bad],
        ]} />
        <CalloutBlock label="Multi-Factor Classification (Damodaran)">
          Inspired by Aswath Damodaran&apos;s 6-stage corporate lifecycle model, the classifier goes beyond
          simple revenue-growth thresholds. Unprofitable does not automatically mean &ldquo;Start-Up&rdquo; — a
          fast-growing, cash-burning company (like early Uber) is &ldquo;Young Growth&rdquo;, while a
          dividend-paying company in a temporary downturn stays &ldquo;Mature Stable&rdquo; rather than
          regressing. Revenue growth uses a 3-year CAGR to smooth cyclical noise, and operating margins
          distinguish companies still scaling (thin margins) from those with established profitability.
        </CalloutBlock>

        <p className="prose">
          During the <strong>Hold Period</strong>, G is
          maintained at full strength. After the hold period expires, the rate decays annually using a
          Variable Decay Rate that scales with the initial growth and is adjusted by multi-factor modifiers:
        </p>

        <FormulaBlock label="Base Variable Decay Rate">
          VDR<sub>base</sub> = max( 2%, G<sub>initial</sub> × VDR_Factor )
        </FormulaBlock>

        <FormulaBlock label="VDR Factor (tiered)">
          G ≥ 20% → 15% &nbsp;|&nbsp; &lt;20% → 10%
        </FormulaBlock>

        <FormulaBlock label="Multi-Factor Adjusted VDR">
          VDR = VDR<sub>base</sub> × Margin_Mod × Profitability_Mod
        </FormulaBlock>

        <FormulaBlock label="Lifecycle Fade Formula">
          G(n) = max( G<sub>initial</sub> − (n − HoldPeriod) × VDR, &nbsp;Dynamic_Floor )
        </FormulaBlock>
      </>
    ),
  },
  {
    id: "modifiers", n: "05", title: "Multi-Factor Modifiers", sub: "What Speeds Up or Slows Down the Fade",
    content: (
      <>
        <p className="prose">
          The base VDR is adjusted by three additional signals that capture the quality and sustainability of growth:
        </p>

        <ManualTable caption="Decay modifiers" head={["Modifier", "Condition", "Effect"]} rows={[
            ["Margin", "Op. Margin ≥ 20%",   "0.8× (slower decay)", C.good],
            ["Margin", "Op. Margin 10–20%",   "1.0× (neutral)",     C.accentAlt],
            ["Margin", "Op. Margin 5–10%",    "1.1× (faster decay)", C.accent],
            ["Margin", "Op. Margin < 5%",     "1.2× (faster decay)", C.bad],
            ["Profit", "TTM EPS ≤ 0",         "1.25× (speculative)", C.bad],
            ["Profit", "TTM EPS > 0",         "1.0× (neutral)",      C.good],
            ["Floor",  "Div Yield > 5%",      "Yield, if above 5%", C.accentAlt],
            ["Floor",  "Div Yield ≤ 5%",      "5% base floor",       C.text2],
        ]} />

        <CalloutBlock label="Why These Modifiers?">
          The lifecycle stage and initial growth magnitude capture the broad trajectory, but they miss
          qualitative differences between companies at the same stage. A &ldquo;Mature Growth&rdquo; company
          with 30% operating margins (wide moat) should decay slower than one with 4% margins (commodity
          business). Similarly, unprofitable companies with speculative growth estimates should fade faster,
          and dividend payers deserve a higher growth floor because their total shareholder return includes
          cash distributions that persist even as EPS growth slows.
        </CalloutBlock>

        <Example title={<>Example A — Pre-Profit Start-Up (70% initial, Start-Up, 3% margin, EPS &lt; 0)</>} rows={[
            ["Base VDR", "max(2%, 30% × 15%) = 4.5%"],
            ["Margin modifier", "3% margin → 1.2×"],
            ["Profitability modifier", "EPS ≤ 0 → 1.25×"],
            ["Adjusted VDR", "4.5% × 1.2 × 1.25 = 6.75%"],
            ["Floor", "5% (no dividend)"],
            ["Year 1", "70%"],
            ["Years 2–7 (hold)", "30%"],
            ["Year 8", "30% − 6.75% = 23.25%"],
            ["Year 9", "23.25% − 6.75% = 16.5%"],
            ["Year 10", "16.5% − 6.75% = 9.75%"],
            ["Year 11+", "5% floor"],
        ]} />

        <Example title={<>Example B — Young Growth Company (35% initial, Young Growth, 25% margin)</>} rows={[
            ["Base VDR", "max(2%, 30% × 15%) = 4.5%"],
            ["Margin modifier", "25% margin → 0.8×"],
            ["Profitability modifier", "EPS > 0 → 1.0×"],
            ["Adjusted VDR", "4.5% × 0.8 = 3.6%"],
            ["Floor", "5% (no dividend)"],
            ["Year 1", "35%"],
            ["Years 2–5 (hold)", "30%"],
            ["Year 6", "30% − 3.6% = 26.4%"],
            ["Year 7", "26.4% − 3.6% = 22.8%"],
            ["Year 11", "8.4%"],
            ["Year 12+", "5% floor"],
        ]} />

        <Example title={<>Example C — Mature Dividend Blue-Chip (12% initial, Mature Growth, 30% margin, 3% yield)</>} rows={[
            ["Base VDR", "max(2%, 12% × 10%) = 2%"],
            ["Margin modifier", "30% margin → 0.8×"],
            ["Profitability modifier", "EPS > 0 → 1.0×"],
            ["Adjusted VDR", "max(2%, 2% × 0.8) = 2%"],
            ["Dynamic Floor", "max(5%, 3% yield) = 5%"],
            ["Years 1–5 (hold)", "12%"],
            ["Year 6", "12% − 2% = 10%"],
            ["Year 7", "10% − 2% = 8%"],
            ["Year 8", "8% − 2% = 6%"],
            ["Year 9+", "5% floor"],
        ]} />

        <CalloutBlock>
          The multi-factor VDR ensures that growth rates decay at a pace informed by the company&apos;s actual
          financial quality. Wide-moat companies with high margins hold their growth longer; unprofitable
          companies with speculative estimates fade faster; and dividend payers never drop below a floor
          that reflects their total shareholder return.
        </CalloutBlock>
      </>
    ),
  },
  {
    id: "guardrails", n: "05", title: "Key Guardrails", sub: "What Keeps the Numbers Sensible",
    content: (
      <>
        <Entries rows={[
          ["Dividend Yield Adder", "The yield is added post-blend, not averaged in. This correctly preserves the growth signal: a 4.9% yield on a 15.5% terminal rate produces 20.4% total compounding, not a misleadingly diluted average."],
          ["Dynamic Floor", "The VDR decay floor is the greater of 5% (GDP + inflation) and the company's dividend yield. A 6% dividend payer floors at 6%, reflecting that even as EPS growth stalls, the total return to shareholders includes persistent cash distributions."],
          ["Margin & Profitability Modifiers", "All modifiers default to neutral (1.0×) when data is unavailable. This ensures the VDR gracefully degrades to the base single-factor model rather than producing distorted results for companies with missing data."],
          ["Shrinking Earnings", "When the growth rate is negative, earnings shrink by that rate every year and payback is still calculated. If they never add up to the price within 30 years, payback shows as 30+."],
          ["Consistency Check", "If historical growth is 50% but analysts expect 5%, the business model may be broken or the industry is maturing rapidly. In these cases, lean more heavily on the lower number."],
        ]} />
      </>
    ),
  },
  {
    id: "lever", n: "06", title: "Pull the Lever", sub: "Random Stock Discovery",
    content: (
      <>
        <p className="prose">
          Pulling the <strong>lever</strong> picks a random publicly traded stock,
          fetches its financial data, and runs the TUP calculation automatically. It draws from every actively
          traded company on the NYSE, NASDAQ, and AMEX — roughly 5,500 — filtering out ETFs, funds, and preferred shares.
        </p>

        <p className="prose">
          Each pull checks up to 15 companies in random order and stops at the first one whose TUP payback is in your
          selected range (5–17 years when no range is selected). The machine remembers what it has checked for a day
          and what it has shown you for a week, so it doesn't repeat a stock and the next pull continues where the
          last one stopped.
        </p>

        <SubHead>Setting the Odds</SubHead>

        <p className="prose">
          Press the odds key by the lever to choose which companies it draws from.
          Each setting narrows the pool so you can target specific types of companies:
        </p>

        <Entries rows={[
          ["Market Cap", "Segment by size — Micro (<$300M), Small ($300M–$2B), Mid ($2B–$10B), or Large (>$10B). Defaults to All."],
          ["Exchange", "Target a specific exchange — NYSE (includes AMEX), NASDAQ, LSE (UK companies in London), or TSX (Canadian companies in Toronto, includes TSXV). Defaults to all US exchanges."],
          ["Sector", "Filter by GICS sector (Technology, Healthcare, Financial Services, etc.). The dropdown lists all 11 standard sectors."],
          ["ETF", "Pick a fund to draw only from the companies in its index: the total US market (VTI), S&P 500 (SPY), Nasdaq-100 (QQQ), Dow Jones (DIA), or one of the 11 S&P 500 sector funds such as XLK. VTI and the sector funds are close approximations, so a few companies may differ from what the real fund holds. Your other settings still apply on top."],
        ]} />

        <CalloutBlock>
          When a pull finds nothing, you can keep looking or tap a suggestion that widens one of your settings.
          Your odds are never loosened on their own.
        </CalloutBlock>
      </>
    ),
  },
];
