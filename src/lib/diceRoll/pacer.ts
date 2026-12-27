/**
 * Client-side token bucket. Keeps dice rolls under the server's rate limits by
 * waiting a moment instead of running into an error.
 */
export class RequestPacer {
  private tokens: number;
  private last: number;
  private readonly capacity: number;
  private readonly perSecond: number;

  constructor(capacity: number, perSecond: number, now = Date.now()) {
    this.capacity = capacity;
    this.perSecond = perSecond;
    this.tokens = capacity;
    this.last = now;
  }

  private refill(now: number) {
    this.tokens = Math.min(this.capacity, this.tokens + ((now - this.last) / 1000) * this.perSecond);
    this.last = now;
  }

  spend(requests: number, now = Date.now()) {
    this.refill(now);
    this.tokens -= requests;
  }

  /** Milliseconds until `requests` can be sent; 0 when they can go now. */
  waitFor(requests: number, now = Date.now()): number {
    this.refill(now);
    return Math.max(0, Math.ceil(((requests - this.tokens) / this.perSecond) * 1000));
  }
}
