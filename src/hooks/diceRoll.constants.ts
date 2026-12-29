// ─── Dice-roll tuning constants ──────────────────────────────────────────────
//
// Request budget per roll (verify before changing any number below):
//
//   4 calls at most to build the pool (3 screener, 1 index), cached per filter set
// + MAX_CHECKS × 2–7 endpoints  (screenPayback: 2 for a company with no positive
//                                earnings, otherwise 6, +1 when FX is needed)
// + 8 endpoints                  (lookupTicker for the winner)
//
// A roll stops at the first match, so the full budget is only spent when the
// filters are narrow: about 15×6 + 12 = 102 requests. Results are remembered,
// so no stock is paid for twice in a day.
//
// Rate-limit budget:
//   - Express proxy: 300 req/min/IP (server/middleware.js:RATE_LIMIT)
//   - nginx: sustained 10 r/s, burst 100, and 20 concurrent requests per IP
//     (server/nginx-rate-limits.conf). BATCH_SIZE × 5 must stay under 20.
//   - FMP plan ceiling: 750 req/min
//
// PACE_* keep any 60 seconds of rolling within the tightest of these:
// 80 + 60×3 = 260 requests, leaving room for sign-in and watchlist calls. Once the burst is spent, batches wait for budget.

export const BATCH_SIZE         = 3;
export const MAX_CHECKS         = 15;
export const PACE_BURST         = 80;
export const PACE_PER_SECOND    = 3;
export const BATCH_REQUESTS     = 26;   // one full batch plus loading its winner
export const BATCH_DELAY_MS     = 200;
export const MIN_SPIN_MS        = 2550; // a pull always spins for 2.5 s, with a little over for drawing the first frame
export const SCREEN_TIMEOUT_MS  = 10000;
export const FULL_TIMEOUT_MS    = 12000;

// Fallback countdown for rate-limit errors when the server doesn't supply a
// Retry-After header (e.g. nginx-emitted 429 or FMP-upstream 429).
export const DEFAULT_RETRY_AFTER_S = 5;
