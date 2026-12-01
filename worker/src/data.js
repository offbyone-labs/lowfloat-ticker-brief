// Market data from Finnhub (free tier: https://finnhub.io/docs/api).
// Endpoints used: /quote, /stock/profile2, /company-news, /calendar/earnings.
// The key lives in the FINNHUB_KEY Worker secret.

const DEFAULT_BASE = "https://finnhub.io/api/v1";

function ymd(d) {
  return d.toISOString().slice(0, 10);
}

async function fh(path, params, key, base = DEFAULT_BASE) {
  const url = new URL(base + path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url.toString(), {
    headers: { "X-Finnhub-Token": key, "User-Agent": "lowfloat-ticker-brief/1.0" },
  });
  if (res.status === 429) throw new DataError("Market data provider is rate limiting us. Try again in a minute.", 503);
  if (res.status === 401 || res.status === 403) throw new DataError("Market data key rejected.", 502);
  if (!res.ok) throw new DataError(`Market data error (${res.status}).`, 502);
  return res.json();
}

export class DataError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

export async function getMarketData(ticker, key, base = DEFAULT_BASE) {
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 86400e3);
  const in60 = new Date(now.getTime() + 60 * 86400e3);

  // Secondary feeds may fail without failing the brief, but we record WHICH failed
  // so the brief never claims "no news" when the news feed was actually down.
  const unavailable = [];
  const soft = (label, p, fallback) => p.catch((e) => {
    console.error("finnhub_soft_error", label, e?.message || e);
    unavailable.push(label);
    return fallback;
  });
  const [quote, profile, news, earnings] = await Promise.all([
    fh("/quote", { symbol: ticker }, key, base),
    soft("company profile", fh("/stock/profile2", { symbol: ticker }, key, base), {}),
    soft("news", fh("/company-news", { symbol: ticker, from: ymd(weekAgo), to: ymd(now) }, key, base), []),
    soft("earnings calendar", fh("/calendar/earnings", { symbol: ticker, from: ymd(now), to: ymd(in60) }, key, base), {}),
  ]);

  // Finnhub returns zeros for unknown symbols.
  if (!quote || !quote.c || !quote.t) {
    throw new DataError(`No price data for "${ticker}". Check the ticker (US-listed stocks only).`, 404);
  }

  const sources = (Array.isArray(news) ? news : [])
    .filter((n) => n && n.headline && n.url && /^https?:\/\//.test(n.url))
    .sort((a, b) => b.datetime - a.datetime)
    .slice(0, 8)
    .map((n, i) => ({
      id: i + 1,
      headline: String(n.headline).slice(0, 220),
      source: String(n.source || "").slice(0, 60),
      url: String(n.url),
      datetime: n.datetime ? new Date(n.datetime * 1000).toISOString() : null,
      summary: String(n.summary || "").slice(0, 400),
    }));

  const nextEarnings = (earnings?.earningsCalendar || [])
    .filter((e) => e.date && e.date >= ymd(now))
    .sort((a, b) => (a.date < b.date ? -1 : 1))[0];

  return {
    ticker,
    company: {
      name: profile?.name || ticker,
      exchange: profile?.exchange || null,
      industry: profile?.finnhubIndustry || null,
      marketCapM: typeof profile?.marketCapitalization === "number" ? profile.marketCapitalization : null,
    },
    quote: {
      price: quote.c,
      change: quote.d,
      changePct: quote.dp,
      high: quote.h,
      low: quote.l,
      open: quote.o,
      prevClose: quote.pc,
      asOf: new Date(quote.t * 1000).toISOString(),
    },
    nextEarnings: nextEarnings
      ? { date: nextEarnings.date, hour: nextEarnings.hour || null, epsEstimate: nextEarnings.epsEstimate ?? null }
      : null,
    sources,
    newsAvailable: !unavailable.includes("news"),
    unavailable,
  };
}
