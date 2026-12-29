# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev       # Start Vite dev server with HMR
npm run build     # Production build to dist/
npm run preview   # Preview production build locally
npm run lint      # Run ESLint on all .ts/.tsx files
npm run typecheck # Run tsc --noEmit (TypeScript type checking)
npm run test      # Run vitest unit tests (single run)
npm run test:watch # Run vitest in watch mode
npm run build:mcp # Rebuild server/mcp/engine.cjs after changing the calculation or lookup
```

## Git Workflow

- **Always create a feature branch before making substantive code changes**
- Branch naming: `feature/`, `fix/`, `refactor/`, etc. for clarity

### Deploy to dev for testing

After committing changes on a feature branch, **always deploy to the dev server first**:

```bash
git push origin feature/my-branch:dev -f
```

This triggers `.github/workflows/deploy-dev.yml` and deploys to `https://dev.tupcalculator.org`. Wait for the user to verify changes on the dev server before proceeding.

### Deploy to production

Only after the user approves changes on dev:

```bash
git checkout main
git merge feature/my-branch
git push origin main
```

This triggers `.github/workflows/deploy.yml` and deploys to `https://tupcalculator.org`.

- **Never merge directly to `main` without deploying to dev first**
- The `dev` branch is a deployment target only — force-push is expected

## CI/CD

Pushing to `main` triggers the GitHub Actions workflow (`.github/workflows/deploy.yml`):
1. **CI job:** `npm ci` → lint → typecheck → test → build
2. **Deploy job:** Temporarily opens SSH for the runner IP, rsyncs `dist/` + `server/` to the EC2 instance, restarts tup-proxy, reloads nginx, runs a health check, then revokes SSH access.

GitHub Secrets required: `EC2_SSH_PRIVATE_KEY`, `EC2_HOST`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`.

The legacy manual deploy script is at `deploy.sh.legacy` (emergency fallback only).

## Infrastructure (Terraform)

All AWS infrastructure is managed in `terraform/` (S3 remote state):
- EC2 instance, security group, key pair
- CloudWatch alarms (status check, CPU, network, billing) + SNS topic
- IAM user + scoped policy

```bash
cd terraform
terraform init    # First time only
terraform plan    # Preview changes
terraform apply   # Apply changes (review plan first!)
```

State backend: S3 bucket `tup-calculator-tfstate` with DynamoDB lock table `tup-calculator-tflock`.

## Environment

The FMP API key can be pre-loaded via an env variable:

```
VITE_FMP_API_KEY=your_key_here
```

Without it, users paste their key directly into the UI.

## Architecture

This is a single-page React 19 app (Vite + TypeScript + JSX). Source files use `.ts`/`.tsx` extensions. The main app entry is `src/App.tsx`; shared domain types live in `src/lib/types.ts`.

### Core Calculation: `calcTUP(inp, mode)`

The TUP ("Time Until Payback") algorithm computes how many years of compounded EPS growth it takes to recover the adjusted share price (enterprise value per share). Two modes:

- **`standard`** — for profitable companies: blends TTM EPS + forward EPS as the base, averages historical EPS growth + analyst growth as the rate. Buy threshold: ≤ 10 years.

Verdict logic: `fallingKnife` (price < 200-day SMA) forces `"avoid"`. Otherwise payback vs threshold determines `strong_buy / buy / hold / avoid`. Growth is capped implicitly at 30 years (SAFETY_CAP).

### FMP API Service: `lookupTicker(ticker, apiKey, log)`

Fires 6 parallel requests to Financial Modeling Prep v3:
1. `/profile` — market cap, sector, industry
2. `/quote` — price, TTM EPS, shares outstanding, 200-SMA
3. `/balance-sheet-statement?limit=1` — debt, cash
4. `/income-statement?limit=4` — revenue, net income (4 years)
5. `/financial-growth?limit=5` — historical EPS growth (5 years)
6. `/analyst-estimates?limit=1` — forward EPS & revenue estimates 

The function derives all `inp` state fields from these responses and returns them for `setInp(...)`.

### UI Structure

The whole site is one slot machine (`src/components/Machine/Machine.tsx`): a marquee (search and header keys), a main cabinet (reels, lever, verdict, payout), a wing (the big glass) and a deck of buttons. `useMachineLayout()` decides how much of it shows:

- `single`: phones, and iPhone Duo shut. The wing is folded into the main cabinet's glass, as extra pages.
- `wide` / `tall`: desktop, tablets and iPhone Duo open. The wing slides out to the side, or below. Unfolding reaches the page only as a window resize.

The lever is always on the right edge of the machine, at every size, in its own rail (`LeverRail`): `lever` on `Machine` adds the rail and puts the main cabinet on the right. The arm is drawn from one number, `--pull`; it swings down on a pull and slings straight back up while the reels turn. Pages without a lever (manual, guide, watchlist) keep it on the left.

The page itself never scrolls. Its height is `--full` (`base.css`), not `100dvh`: opened from the Home Screen, iOS leaves the status bar's height out of `100dvh`. Content is split into channels (`Screen` pages), long tables turn pages (`useRowsThatFit`), and only long text scrolls inside its glass. Check a change at 382×580 and 951×585 (iPhone Duo shut and open), 669×867, 669×951 (upright from the Home Screen, insets 82 and 34), 390×664, 320×568, 1280×665 and 1440×900.

The price graph draws its own lines (`Traces.tsx`): glowing strokes and a spark that runs across once. Recharts only does the axes and the tooltip there. The metric wheel (`MetricWheel`) is drawn in the same light, by a sonar sweep that goes round once. They share `src/lib/glow.ts`.

The charts and the pages off the first screen load right after it (`src/lazyParts.ts`). If one can't be fetched, `PartBoundary` shows a message in its place.

While the reels turn the glass runs a coin game (`CoinDrop`, rules in `src/lib/coinGame/game.ts`). One game lasts the whole visit, so stacks carry over between spins. The gamepad key in the marquee leaves the game on the glass (`playing`) until that key, a deck button or the lever ends it; without a spin on, every stack pays the same. Points wait in localStorage and are added to the account through `/api/game` (`server/routes-game.js`, table `game_scores`) once someone is signed in.

Deploying `dev` also installs `server/nginx.conf`, which is production's: a change to that file is live on both as soon as it reaches `dev`.

`App.tsx` picks the view (play, manual, guide, watchlist) and the sheet over the glass (odds, roll messages). When a company is found, `useReveal` brings it up in stages (first reel, then the big glass while the other reels, name and verdict land, then payout); the coin game goes off as the reels start to land, and the deck stays lit throughout; pressing another deck button changes the channel with a short burst of static (`tuning`); a tap or key skips to the end. `useTickerFetch` holds the calculator inputs, and `result` is derived from them with `calcTUP`. Guru rows open on click only, never on hover.

### Styling

Dark pixel grunge. Component styles are CSS classes; inline styles are for values that depend on data.

- `src/styles/base.css`: tokens, fonts, resets, sr-only, focus
- `src/styles/machine.css`: cabinet, glass, reels, lever, deck, layouts and the unfolding animation
- `src/styles/parts.css`: everything shown on the glass
- `src/lib/theme.ts`: the same colours (`C`) for charts and data-dependent values
- `src/assets/*.png`: textures from `scripts/make-textures.mjs`, and the verdict symbols from `scripts/make-symbols.mjs`

Icons are drawn as pixel grids by `PixelIcon`, and the detailed verdict symbols are `VerdictSymbol`.

Buttons are raised caps that sink when pressed (`src/styles/base.css`). A new kind of button sets `--cap`, `--hi`, `--lo` and `--depth` and joins the selector list there; `src/lib/pressFeel.ts` marks the pressed one with `data-down`.

Safari: don't let layout depend on `:has()` with siblings that come and go, and don't counter-rotate SVG text with CSS. Both broke there while working in Chromium. Use a data attribute, or work positions out in code (`MetricWheel`).

Fonts are bundled with `@fontsource` (Press Start 2P, Silkscreen, VT323); production's CSP blocks fonts from `data:` URLs, so `vite.config.ts` never inlines them. All motion has a `prefers-reduced-motion` fallback.

### ESLint

`no-unused-vars` is configured to ignore variables matching `^[A-Z_]` (uppercase/underscore prefix), accommodating React component names and constants.

## Accessibility

All UI work must meet WCAG 2.1 AA. Full accessibility guidelines (semantic HTML, keyboard navigation, ARIA patterns, color contrast, forms, audit checklist) are in the `accessibility-tools` skill.
