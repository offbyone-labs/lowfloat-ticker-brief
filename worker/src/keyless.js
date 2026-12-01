// Keyless market data: works with no API keys at all.
//  - Price, session range, company and earnings date: Robinhood's public market-data endpoints
//    (api.robinhood.com/marketdata/*, /instruments). No login or key needed.
//  - "What happened": the company's recent SEC filings from EDGAR (official US government data,
//    keyless; the SEC asks for a descriptive User-Agent and at most 10 requests/second).
// Returns the same shape as getMarketData() in data.js, plus sourceKind: "filings".
import { DataError } from "./data.js";
import CIKS from "./sec-ciks.js";

const RH = "https://api.robinhood.com";
const SEC_SUBMISSIONS = "https://data.sec.gov/submissions/";
const UA = "LowfloatLabs-TickerBrief/1.0 (+https://lowfloat-ticker-brief.pages.dev)";
const TIMEOUT_MS = 8000;

const EXCHANGES = { XNAS: "NASDAQ", XNYS: "NYSE", ARCX: "NYSE Arca", BATS: "Cboe BZX", XASE: "NYSE American", OTCM: "OTC" };

// Plain-English labels for 8-K items (https://www.sec.gov/files/form8-k.pdf).
const ITEMS_8K = {
  "1.01": "entered a material agreement",
  "1.02": "ended a material agreement",
  "1.03": "bankruptcy or receivership",
  "1.05": "cybersecurity incident",
  "2.01": "completed an acquisition or sale of assets",
  "2.02": "results of operations (earnings)",
  "2.03": "took on a new debt obligation",
  "2.04": "debt obligation accelerated",
  "2.05": "exit or restructuring costs",
  "2.06": "material impairment",
  "3.01": "exchange listing notice",
  "3.02": "unregistered sale of shares",
  "3.03": "change to shareholder rights",
  "4.01": "auditor change",
  "4.02": "past financials no longer reliable",
  "5.01": "change in control",
  "5.02": "executive or director change",
  "5.03": "bylaws or fiscal-year change",
  "5.07": "shareholder vote results",
  "7.01": "Regulation FD disclosure",
  "8.01": "other events",
};

// Forms worth surfacing as "what happened" (insider Form 4s are summarized as one line).
const FORMS = {
  "8-K": "Current report",
  "8-K/A": "Amended current report",
  "6-K": "Foreign issuer report",
  "10-Q": "Quarterly report",
  "10-K": "Annual report",
  "20-F": "Annual report (foreign issuer)",
  "DEF 14A": "Proxy statement",
  "S-1": "Registration statement",
  "S-3": "Shelf registration",
  "SC 13D": "Beneficial ownership report (may concern another company)",
  "SC 13D/A": "Beneficial ownership report, amended (may concern another company)",
  "SCHEDULE 13D": "Beneficial ownership report (may concern another company)",
  "SCHEDULE 13D/A": "Beneficial ownership report, amended (may concern another company)",
};

async function getJson(url, { sec = false, allow404 = false } = {}) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cf: sec ? { cacheTtl: 300, cacheEverything: true } : undefined,
  });
  if (res.status === 404 && allow404) return null;
  if (res.status === 429) throw new DataError("Market data provider is busy. Try again in a minute.", 503);
  if (!res.ok) throw new DataError(`Market data error (${res.status}).`, 502);
  return res.json();
}

const num = (v) => {
  const n = typeof v === "number" ? v : parseFloat(v);
  return Number.isFinite(n) ? n : null;
};
const round = (n, d = 2) => (n == null ? null : Math.round(n * 10 ** d) / 10 ** d);

function filingSources(sub, cik, now) {
  const r = sub?.filings?.recent;
  if (!r || !Array.isArray(r.form)) return [];
  const cutoff = (days) => new Date(now.getTime() - days * 86400e3).toISOString().slice(0, 10);
  // "recent" is newest first and can hold thousands of rows for heavy filers (e.g. banks' 424B2 notes),
  // so scan until we pass the 30-day cutoff instead of a fixed row count.
  const oldest = cutoff(30);
  const rows = [];
  for (let i = 0; i < r.form.length; i++) {
    if (r.filingDate[i] < oldest) break;
    rows.push({ form: r.form[i], date: r.filingDate[i], acc: r.accessionNumber[i], doc: r.primaryDocument[i], items: r.items?.[i] || "", accepted: r.acceptanceDateTime?.[i] || null });
  }
  // Last 14 days; widen to 30 if the company was quiet.
  let window = 14;
  let recent = rows.filter((x) => x.date >= cutoff(window));
  if (!recent.some((x) => FORMS[x.form])) { window = 30; recent = rows.filter((x) => x.date >= cutoff(window)); }

  const out = [];
  for (const x of recent) {
    const label = FORMS[x.form];
    if (!label) continue;
    let headline = `${x.form}: ${label}`;
    if (x.form.startsWith("8-K") && x.items) {
      const what = x.items.split(",").map((s) => ITEMS_8K[s.trim()]).filter(Boolean);
      if (what.length) headline = `${x.form}: ${what.join("; ")}`;
    }
    out.push({
      headline,
      source: "SEC EDGAR",
      url: `https://www.sec.gov/Archives/edgar/data/${cik}/${String(x.acc).replace(/-/g, "")}/${x.doc}`,
      datetime: x.accepted ? new Date(x.accepted).toISOString() : `${x.date}T00:00:00.000Z`,
      summary: `Filed ${x.date}.`,
    });
    if (out.length >= 6) break;
  }
  const insider = recent.filter((x) => x.form === "4");
  if (insider.length && out.length < 8) {
    out.push({
      headline: `${insider.length} Form 4 ownership filing${insider.length > 1 ? "s" : ""} by or about the company in the last ${window} days`,
      source: "SEC EDGAR",
      url: `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${cik}&type=4&owner=include&count=40`,
      datetime: `${insider[0].date}T00:00:00.000Z`,
      summary: "Directors, officers or large holders reported changes in their holdings; some may concern other companies.",
    });
  }
  return { list: out, window };
}

async function getQuote(sym, ticker) {
  const res = await fetch(`${RH}/marketdata/quotes/?symbols=${sym}`, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 404) return null;
  if (res.status === 400) {
    const body = await res.json().catch(() => ({}));
    if (Array.isArray(body?.inactive_instruments) && body.inactive_instruments.length) {
      throw new DataError(`"${ticker}" is no longer trading (delisted or inactive).`, 404);
    }
    return null;
  }
  if (res.status === 429) throw new DataError("Market data provider is busy. Try again in a minute.", 503);
  if (!res.ok) throw new DataError(`Market data error (${res.status}).`, 502);
  return res.json();
}

export async function getKeylessData(ticker, env) {
  const now = new Date();
  const rhTicker = ticker.replace(/-/g, "."); // Robinhood uses BRK.B; SEC uses BRK-B
  const sym = encodeURIComponent(rhTicker);
  const unavailable = [];
  const soft = (label, p, fallback) => p.catch((e) => {
    console.error("keyless_soft_error", label, e?.message || e);
    unavailable.push(label);
    return fallback;
  });

  const [quotes, fund, inst, earn] = await Promise.all([
    getQuote(sym, ticker),
    soft("session range", getJson(`${RH}/marketdata/fundamentals/${sym}/`, { allow404: true }), null),
    soft("company profile", getJson(`${RH}/instruments/?symbol=${sym}`), null),
    soft("earnings calendar", getJson(`${RH}/marketdata/earnings/?symbol=${sym}`, { allow404: true }), null),
  ]);

  const q = quotes?.results?.[0];
  const price = num(q?.last_trade_price);
  const prevClose = num(q?.adjusted_previous_close) ?? num(q?.previous_close);
  if (!q || price == null || prevClose == null) {
    throw new DataError(`No price data for "${ticker}". Check the ticker (US-listed stocks and ETFs only).`, 404);
  }

  // SEC filings need the CIK (map lookup), then one submissions call. ETFs/funds may have none.
  let sources = [];
  let filingWindow = 14;
  const cik = CIKS[rhTicker.replace(/\./g, "-")] || CIKS[rhTicker] || null;
  const secEntry = cik ? { cik } : null;
  if (secEntry) {
    const cik10 = String(secEntry.cik).padStart(10, "0");
    const sub = await soft("SEC filings", getJson(`${SEC_SUBMISSIONS}CIK${cik10}.json`, { sec: true }), null);
    if (sub) {
      const f = filingSources(sub, secEntry.cik, now);
      sources = f.list || [];
      filingWindow = f.window || 14;
    }
  }
  sources = sources.map((s, i) => ({ id: i + 1, ...s }));

  const i0 = inst?.results?.[0];
  const marketCode = typeof i0?.market === "string" ? (i0.market.match(/markets\/([A-Z]+)/) || [])[1] : null;
  const today = now.toISOString().slice(0, 10);
  const upcoming = (earn?.results || [])
    .filter((e) => e?.report?.date && e.report.date >= today)
    .sort((a, b) => (a.report.date < b.report.date ? -1 : 1))[0];

  const change = round(price - prevClose, 4);
  const ext = num(q.last_extended_hours_trade_price);

  return {
    ticker,
    company: {
      name: i0?.simple_name || i0?.name || ticker,
      exchange: (marketCode && EXCHANGES[marketCode]) || null,
      industry: fund?.industry || null,
      marketCapM: num(fund?.market_cap) != null ? round(num(fund.market_cap) / 1e6, 1) : null,
    },
    quote: {
      price,
      change: round(change, 2),
      changePct: round((change / prevClose) * 100, 2),
      high: num(fund?.high),
      low: num(fund?.low),
      open: num(fund?.open),
      prevClose,
      extendedPrice: ext != null && Math.abs(ext - price) > 0.0001 ? ext : null,
      asOf: new Date(q.venue_last_trade_time || q.updated_at || now).toISOString(),
    },
    nextEarnings: upcoming
      ? { date: upcoming.report.date, hour: upcoming.report.timing === "am" ? "bmo" : upcoming.report.timing === "pm" ? "amc" : null, epsEstimate: num(upcoming.eps?.estimate) }
      : null,
    sources,
    sourceKind: "filings",
    secCovered: Boolean(secEntry),
    filingWindowDays: filingWindow,
    newsAvailable: !unavailable.includes("SEC filings"),
    unavailable,
    dataSource: "Robinhood market data + SEC EDGAR",
  };
}
