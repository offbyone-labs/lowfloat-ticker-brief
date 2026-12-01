// Lowfloat Labs: Ticker Brief Agent Worker.
// Routes: GET /api/brief?t=TICKER, GET /api/health, GET /api/stats
import { getMarketData, DataError } from "./data.js";
import { templateBrief } from "./template.js";
import { aiBrief } from "./brief.js";
import { SAMPLES } from "./sample.js";
import { clientKey } from "./net.js";
export { IpLimiter, DeskCounter } from "./limiter.js";

const TICKER_RE = /^[A-Z][A-Z.\-]{0,5}$/;
const CACHE_TTL_LIVE = 15 * 60; // seconds
const CACHE_TTL_TEMPLATE = 10 * 60;
const CACHE_TTL_DEGRADED = 2 * 60;
const DISCLAIMER_AI = "Not financial advice. AI-generated from public data and may be wrong. Do your own research.";
const DISCLAIMER_TEMPLATE = "Not financial advice. Written automatically from public market data and may be wrong or delayed. Do your own research.";
const SAMPLE_DISCLAIMER = "SAMPLE DATA: illustrative only, not real prices or news. Not financial advice.";

function today() {
  return new Date().toISOString().slice(0, 10);
}

function corsHeaders(req, env) {
  const origin = req.headers.get("Origin");
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  const h = {
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (!origin) return h;
  let ok = allowed.includes(origin);
  if (!ok && env.PAGES_PROJECT) {
    // Allow preview deployments: https://<hash>.<project>.pages.dev
    try {
      const u = new URL(origin);
      ok = u.protocol === "https:" && (u.hostname === `${env.PAGES_PROJECT}.pages.dev` || u.hostname.endsWith(`.${env.PAGES_PROJECT}.pages.dev`));
    } catch {}
  }
  if (ok) h["Access-Control-Allow-Origin"] = origin;
  return h;
}

function json(body, status, req, env, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...corsHeaders(req, env),
      ...extra,
    },
  });
}

// Daily counters live in one Durable Object ("desk"): atomic, no KV write quota.
function desk(env) {
  return env.DESK ? env.DESK.get(env.DESK.idFromName("desk")) : null;
}

let statsMemo = { at: 0, value: null }; // per-isolate 10s memo so polling /api/stats stays cheap
async function readStats(env) {
  if (Date.now() - statsMemo.at < 10_000 && statsMemo.value) return statsMemo.value;
  const d = desk(env);
  if (!d) return null;
  try {
    const v = await d.stats();
    statsMemo = { at: Date.now(), value: v };
    return v;
  } catch (e) {
    console.error("desk_stats_error", e?.message || e);
    return null;
  }
}

// Per-IP limits. Primary: Durable Object (strongly consistent). Backup: Workers rate-limit binding.
async function limit(env, ip, kind) {
  const perMin = kind === "fresh" ? parseInt(env.FRESH_PER_MIN || "4", 10) : parseInt(env.ALL_PER_MIN || "12", 10);
  const perDay = kind === "fresh" ? parseInt(env.FRESH_PER_DAY || "40", 10) : 0;
  if (env.LIMITER) {
    try {
      const stub = env.LIMITER.get(env.LIMITER.idFromName(ip));
      return await stub.hit(kind, perMin, perDay);
    } catch (e) {
      console.error("limiter_do_error", e?.message || e);
    }
  }
  const binding = kind === "fresh" ? env.RL_FRESH : env.RL_ALL;
  if (!binding) return { ok: true, retryAfter: 0 };
  try {
    const { success } = await binding.limit({ key: `${kind}:${ip}` });
    return { ok: success, retryAfter: 60 };
  } catch (e) {
    console.error("ratelimit_error", e?.message || e);
    return { ok: true, retryAfter: 0 };
  }
}

async function handleBrief(req, env, ctx) {
  const url = new URL(req.url);
  const ticker = (url.searchParams.get("t") || "").trim().toUpperCase().replace(/^\$/, "");
  if (!TICKER_RE.test(ticker)) {
    return json({ error: "bad_ticker", message: "Type a US stock ticker: 1–6 letters, like NVDA or BRK.B." }, 400, req, env);
  }

  // The Worker has no public URL (workers_dev = false); it is reached only through the
  // Pages service binding, which always sets X-LF-Client-IP from the visitor's CF-Connecting-IP.
  const ip = clientKey(req.headers.get("X-LF-Client-IP") || req.headers.get("CF-Connecting-IP"));
  const all = await limit(env, ip, "all");
  if (!all.ok) {
    return json({ error: "rate_limited", message: "Easy, chief. Too many requests. Wait a minute and try again.", retryAfter: all.retryAfter }, 429, req, env, { "Retry-After": String(all.retryAfter || 60) });
  }

  // SAMPLE mode: no market-data key configured.
  if (!env.FINNHUB_KEY) {
    const s = SAMPLES[ticker] || SAMPLES.NVDA;
    const { brief, ...data } = s;
    return json({
      mode: "sample",
      ...data,
      brief,
      cached: false,
      generatedAt: s.quote.asOf,
      disclaimer: SAMPLE_DISCLAIMER,
      notice: SAMPLES[ticker]
        ? "Sample mode: live data keys are not set yet. Everything below is illustrative."
        : `Sample mode only covers NVDA, TSLA and AAPL. Showing the NVDA sample instead of ${ticker}. Live data keys are not set yet.`,
    }, 200, req, env);
  }

  // Cache hit?
  const cacheKey = `brief:v2:${ticker}`;
  if (env.BRIEFS) {
    try {
      const hit = await env.BRIEFS.get(cacheKey, "json");
      if (hit) return json({ ...hit, cached: true }, 200, req, env);
    } catch (e) {
      console.error("kv_read_error", e?.message || e); // treat as a cache miss
    }
  }

  // Fresh brief: stricter per-IP limit.
  const fresh = await limit(env, ip, "fresh");
  if (!fresh.ok) {
    const msg = fresh.reason === "day"
      ? "You've hit today's limit for fresh briefs. Cached briefs still load. Come back tomorrow (UTC)."
      : "Scoop needs a breather. You can file a few fresh briefs per minute. Try again shortly.";
    return json({ error: "rate_limited", message: msg, retryAfter: fresh.retryAfter }, 429, req, env, { "Retry-After": String(fresh.retryAfter || 60) });
  }

  let data;
  try {
    data = await getMarketData(ticker, env.FINNHUB_KEY, env.FINNHUB_BASE || undefined); // FINNHUB_BASE: local testing only
  } catch (e) {
    const status = e instanceof DataError ? e.status : 502;
    return json({ error: status === 404 ? "unknown_ticker" : "data_error", message: e.message || "Market data unavailable." }, status, req, env);
  }

  let mode = "template";
  let brief;
  let model = null;
  let note = null;
  const dailyCap = parseInt(env.DAILY_AI_CAP || "300", 10);

  if (env.ANTHROPIC_API_KEY) {
    // Reserve a slot against the daily AI cap first. If the counter is unreachable, stay safe on cost.
    let reserve = "error";
    const d = desk(env);
    try {
      if (d) reserve = (await d.reserveAi(dailyCap)) ? "ok" : "cap";
    } catch (e) {
      console.error("desk_reserve_error", e?.message || e);
    }
    if (reserve === "cap") {
      note = "Daily AI budget reached; this brief was written from a template using real data.";
    } else if (reserve === "error") {
      note = "The AI writer is unavailable right now; this brief was written from a template using real data.";
    } else {
      try {
        const r = await aiBrief(data, env);
        brief = r.brief;
        model = r.model;
        mode = "live";
      } catch (e) {
        console.error("ai_error", ticker, e?.status || "", e?.message || e);
        note = "The AI writer is unavailable right now; this brief was written from a template using real data.";
        if (!e?.billed) ctx.waitUntil(d.releaseAi().catch((err) => console.error("desk_release_error", err?.message || err)));
      }
    }
  } else {
    note = "AI key not set yet; this brief was written from a template using real data.";
  }
  if (!brief) brief = templateBrief(data);
  if (data.unavailable.length) {
    const what = data.unavailable.join(", ");
    note = [note, `Part of our data feed (${what}) didn't respond, so this brief may be missing context. Try again in a few minutes.`].filter(Boolean).join(" ");
  }

  const payload = {
    mode,
    ...data,
    brief,
    model,
    note,
    generatedAt: new Date().toISOString(),
    disclaimer: mode === "live" ? DISCLAIMER_AI : DISCLAIMER_TEMPLATE,
  };

  const jobs = [];
  const d = desk(env);
  if (d) jobs.push(d.recordFiled().then((v) => { statsMemo = { at: Date.now(), value: v }; }));
  // Degraded briefs (part of the feed failed) get a short cache so we retry soon without hammering Finnhub.
  if (env.BRIEFS) {
    const ttl = data.unavailable.length ? CACHE_TTL_DEGRADED : mode === "live" ? CACHE_TTL_LIVE : CACHE_TTL_TEMPLATE;
    jobs.push(env.BRIEFS.put(cacheKey, JSON.stringify(payload), { expirationTtl: ttl }));
  }
  ctx.waitUntil(Promise.allSettled(jobs).then((rs) => rs.forEach((r) => r.status === "rejected" && console.error("post_write_error", r.reason?.message || r.reason))));

  return json({ ...payload, cached: false }, 200, req, env);
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(req, env) });
    if (req.method !== "GET") return json({ error: "method_not_allowed" }, 405, req, env);

    try {
      if (url.pathname === "/api/brief") return await handleBrief(req, env, ctx);
      if (url.pathname === "/api/health") {
        return json({
          ok: true,
          time: new Date().toISOString(),
          ai: Boolean(env.ANTHROPIC_API_KEY),
          data: Boolean(env.FINNHUB_KEY),
          mode: !env.FINNHUB_KEY ? "sample" : env.ANTHROPIC_API_KEY ? "live" : "template",
          model: env.ANTHROPIC_API_KEY ? env.MODEL || "claude-opus-5-5" : null,
        }, 200, req, env);
      }
      if (url.pathname === "/api/stats") {
        const s = await readStats(env);
        return json({ date: today(), filed: s ? s.filed : null, lastFiledAt: s ? s.lastFiledAt : null }, 200, req, env, { "Cache-Control": "public, max-age=10" });
      }
      if (url.pathname === "/" ) {
        return json({ name: "Lowfloat Labs Ticker Brief API", endpoints: ["/api/brief?t=NVDA", "/api/health", "/api/stats"] }, 200, req, env);
      }
      return json({ error: "not_found" }, 404, req, env);
    } catch (e) {
      console.error("unhandled", e?.message || e);
      return json({ error: "server_error", message: "Something broke on our side. Try again." }, 500, req, env);
    }
  },
};
