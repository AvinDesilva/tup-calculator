// ─── Dice-roll tuning constants ──────────────────────────────────────────────
//
// Request budget per roll (verify before changing any number below):
//
//   3 screener calls at most, cached per filter set
// + MAX_CHECKS × 2–7 endpoints  (screenPayback: 2 for a company with no positive
//                                earnings, otherwise 6, +1 when FX is needed)
// + 8 endpoints                  (lookupTicker for the winner)
//
// A roll stops at the first match, so the full budget is only spent when the
// filters are narrow: about 20×6 + 11 = 131 requests. Results are remembered,
// so no stock is paid for twice in a day.
//
// Rate-limit budget:
//   - Express proxy: 300 req/min/IP (server/middleware.js:RATE_LIMIT)
//   - nginx: sustained 10 r/s, burst 100, and 20 concurrent requests per IP
//     (server/nginx-rate-limits.conf). BATCH_SIZE × 5 must stay under 20.
//   - FMP plan ceiling: 750 req/min

export const BATCH_SIZE         = 3;
export const MAX_CHECKS         = 20;
export const BATCH_DELAY_MS     = 200;
export const SCREEN_TIMEOUT_MS  = 10000;
export const FULL_TIMEOUT_MS    = 12000;

// Fallback countdown for rate-limit errors when the server doesn't supply a
// Retry-After header (e.g. nginx-emitted 429 or FMP-upstream 429).
export const DEFAULT_RETRY_AFTER_S = 5;
