import { vi } from "vitest";
import type { CompanyData } from "./realCompanies.fixture.ts";

/** Answers the app's market data requests with one company's figures. */
export function stubCompany(c: CompanyData): void {
  vi.stubGlobal("fetch", vi.fn(async (url: string | URL) => {
    const u = String(url);
    const pair = Object.keys(c.fx ?? {}).find(p => u.includes(`/quote?symbol=${p}`));
    const data = pair ? [{ price: c.fx![pair] }]
      : u.includes("historical-price") ? { priceHistory: [] }
      : u.includes("/profile") ? [c.profile]
      : u.includes("/quote") ? [c.quote]
      : u.includes("/balance-sheet") ? c.balance
      : u.includes("/income-statement") ? c.income
      : u.includes("/analyst-estimates") ? c.estimates
      : u.includes("/dividends") ? c.dividends
      : [];
    return new Response(JSON.stringify(data));
  }));
}
