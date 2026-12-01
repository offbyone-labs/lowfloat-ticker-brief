# Ticker Brief Agent: Lowfloat Labs

Type a stock ticker and get a short brief laid out like a news column: **headline, what the price did, likely drivers with numbered sources, and what to watch.** Every brief carries a "Not financial advice" line.

- **Site:** https://lowfloat-ticker-brief.pages.dev
- **Docs:** https://lowfloat-ticker-brief.pages.dev/docs
- **API:** same origin, under `/api/*` (see below)

## How it works

```
browser (site/) ──GET /api/brief?t=NVDA──▶ Pages Function ──service binding──▶ Worker (worker/)
                                                                              ├─ per-IP limits + daily AI budget (Durable Objects)
                                                                              ├─ KV cache (15 min per ticker)
                                                                              ├─ Finnhub: quote, profile, 7-day news, earnings calendar
                                                                              └─ Claude (Anthropic API): structured JSON brief
```

- `site/` is the static front end: plain HTML/CSS/JS, no framework. The CA strip and links are configured in `site/config.js`.
- `functions/api/[[path]].js` is a Cloudflare Pages Function. It forwards `/api/*` to the Worker over a service binding, so the API lives on the site's own domain.
- `worker/` is the API, a Cloudflare Worker (`worker/src/`).

| Mode | When | Label on the brief |
|---|---|---|
| `live` | `FINNHUB_KEY` and `ANTHROPIC_API_KEY` are set | "AI brief" |
| `template` | `FINNHUB_KEY` is set, but there's no AI key, the daily AI cap is hit, or the AI call errors | "Auto-template" (real numbers, no AI) |
| `sample` | no `FINNHUB_KEY` | "SAMPLE DATA" stamp and banner (bundled NVDA/TSLA/AAPL fixtures) |

### Data sources
- **Price and news: [Finnhub](https://finnhub.io) free tier** (60 calls/min). Endpoints: `/quote`, `/stock/profile2`, `/company-news`, `/calendar/earnings`. Each fresh brief uses 4 calls.
- **AI: Claude via `@anthropic-ai/sdk`.** The default model is `claude-opus-5-5` (set with the `MODEL` var). It uses `effort: "low"`, JSON-schema structured output, and server-side refusal fallback on models that support it.

### Guardrails
- API keys live only in Worker secrets. Nothing secret ships to the browser.
- Per-IP limits run in a Durable Object, so they're strongly consistent: 12 brief requests/min, of which 4 can be fresh, plus 40 fresh briefs per IP per UTC day. IPv6 clients are grouped by /64. The client IP comes from Cloudflare, and the Pages Function overwrites it on every request, so it can't be spoofed.
- A global `DAILY_AI_CAP` (default 300) limits AI-written briefs per UTC day. Each slot is reserved atomically before the Claude call; once the cap is hit, briefs use the template.
- If part of the Finnhub feed fails, the brief says so and is cached for only 2 minutes. An AI call that fails before billing gives its daily slot back.
- News text is passed to the model as untrusted data. The model may cite only the supplied source ids, and invalid ids are dropped server-side. The front end renders every string with `textContent` and links only `http(s)` URLs. The site has a strict CSP.

## API

```
GET /api/brief?t=NVDA   → { mode, ticker, company, quote, sources[], brief{headline, dek, price_move, drivers[], watch[]}, disclaimer, cached, generatedAt }
GET /api/health         → { ok, mode: "live"|"template"|"sample", ai, data, model, time }
GET /api/stats          → { date, filed, lastFiledAt }   (fresh briefs filed today, UTC)
```

Errors return `{ error, message }` with status 400 (bad ticker), 404 (unknown ticker), 429 (rate limited) or 5xx.

## Run it yourself

Declare these in your own `wrangler.toml` for the Worker:
- a KV namespace bound as `BRIEFS`
- Durable Objects `LIMITER` → `IpLimiter` and `DESK` → `DeskCounter` (SQLite-backed)
- optionally, Rate Limiting bindings `RL_ALL` and `RL_FRESH`
- vars `MODEL`, `DAILY_AI_CAP`, `ALL_PER_MIN`, `FRESH_PER_MIN` and `FRESH_PER_DAY`
- var `ALLOWED_ORIGINS` (comma-separated). It's only needed when the site is served from a different origin than the API, e.g. `http://localhost:8788,http://127.0.0.1:8788` for local dev

Set the secrets `ANTHROPIC_API_KEY` and `FINNHUB_KEY` with `wrangler secret put <NAME>`. The Pages project needs a service binding named `API` that points to the Worker.

```bash
cd worker && npm install
npm test            # offline test (mocked Finnhub + Anthropic)
npx wrangler dev    # local API on :8787
```

For a local site, set `apiBase: "http://127.0.0.1:8787"` in `site/config.js`, then serve `site/` on port 8788.

Not financial advice. Experimental software.
