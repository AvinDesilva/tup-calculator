"use strict";

/** Ticker search for the MCP server. Stock lookups live in engine.cjs. */

const FMP_BASE = "https://financialmodelingprep.com/stable";

function fmpUrl(endpoint, params, apiKey) {
  const qs = new URLSearchParams({ ...params, apikey: apiKey });
  return `${FMP_BASE}/${endpoint}?${qs}`;
}

async function fmpFetch(endpoint, params, apiKey) {
  try {
    const res = await fetch(fmpUrl(endpoint, params, apiKey));
    return res.ok ? res.json() : [];
  } catch {
    return [];
  }
}

/**
 * Search for ticker symbols matching a query.
 */
async function searchTickers(query, apiKey) {
  const [symbolRes, nameRes] = await Promise.all([
    fmpFetch("search-symbol", { query, limit: "15" }, apiKey),
    fmpFetch("search-name", { query, limit: "15" }, apiKey),
  ]);

  const US_EXCHANGES = new Set(["NASDAQ", "NYSE", "AMEX", "NYSEAMERICAN", "NYSEARCA"]);
  const seen = new Set();
  const merged = [];
  for (const item of [...symbolRes, ...nameRes]) {
    if (!item.symbol || seen.has(item.symbol)) continue;
    seen.add(item.symbol);
    merged.push({
      symbol: item.symbol,
      name: item.name || item.companyName || "",
      exchange: item.exchangeShortName || item.exchange || "",
      currency: item.currency || "",
    });
  }

  // Prefer US exchanges, exact matches first
  const uq = query.toUpperCase();
  merged.sort((a, b) => {
    const aUS = US_EXCHANGES.has(a.exchange.toUpperCase()) ? 0 : 1;
    const bUS = US_EXCHANGES.has(b.exchange.toUpperCase()) ? 0 : 1;
    if (aUS !== bUS) return aUS - bUS;
    const aExact = a.symbol.toUpperCase() === uq ? 0 : 1;
    const bExact = b.symbol.toUpperCase() === uq ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;
    return a.symbol.localeCompare(b.symbol);
  });

  return merged.slice(0, 10);
}

module.exports = { searchTickers };
