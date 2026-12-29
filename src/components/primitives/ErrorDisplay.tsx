import { useState, useEffect } from "react";
import { DEFAULT_RETRY_AFTER_S } from "../../hooks/diceRoll.constants.ts";

// `retryAfter` is the seconds value the server asked us to wait. Comes from the
// Express middleware's Retry-After header / JSON body (`server/middleware.js`).
// Falls back to DEFAULT_RETRY_AFTER_S when null (nginx-emitted 429s and FMP
// upstream 429s don't carry the header).
export function ErrorDisplay({ error, retryAfter }: { error: string; retryAfter?: number | null }) {
  const isRateLimit = /rate limit/i.test(error);
  const initial = retryAfter && retryAfter > 0 ? retryAfter : DEFAULT_RETRY_AFTER_S;
  const [countdown, setCountdown] = useState(initial);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!isRateLimit) { setCountdown(initial); return; }
    setCountdown(initial);
    const iv = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) { clearInterval(iv); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [error, isRateLimit, initial]);

  if (!error) return null;

  if (!isRateLimit) return <span role="alert" className="error">{error}</span>;

  // The countdown is outside the alert, or it would be read out every second
  return countdown === 0
    ? <span role="alert" className="good">API limit reset. Pull again!</span>
    : <span className="error"><span role="alert">API rate limit reached.</span> Try again in {countdown}s</span>;
}
