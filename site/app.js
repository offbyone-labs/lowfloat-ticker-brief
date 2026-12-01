// Ticker Brief by Lowfloat Labs: front end.
// All brief text from the API is inserted with textContent / text nodes (never innerHTML).
(function () {
  "use strict";
  const C = Object.assign({ ticker: "TBRIEF", ca: null, ponsUrl: null, explorerUrl: null, apiBase: "", githubUrl: null, xUrl: null, labsName: "Lowfloat Labs" }, window.COIN || {});
  const API = String(C.apiBase || "").replace(/\/+$/, "");
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const TICKER_RE = /^[A-Z][A-Z.\-]{0,5}$/;
  const CHIPS = ["NVDA", "TSLA", "AAPL", "SPY", "GME", "AMD", "HOOD"];
  const SVG_NS = "http://www.w3.org/2000/svg";

  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else n.setAttribute(k, v === true ? "" : v);
    }
    for (const k of kids) if (k != null) n.append(k);
    return n;
  }
  function safeUrl(u) {
    try { const x = new URL(u); return x.protocol === "https:" || x.protocol === "http:" ? x.href : null; } catch { return null; }
  }
  function toast(msg) {
    const t = el("div", { class: "toast", role: "status", text: msg });
    document.body.append(t);
    setTimeout(() => t.remove(), 1800);
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch {
      const ta = el("textarea", { "aria-hidden": "true" }); ta.style.position = "fixed"; ta.style.left = "-9999px"; ta.value = text; document.body.append(ta); ta.select();
      let ok = false; try { ok = document.execCommand("copy"); } catch {} ta.remove(); return ok;
    }
  }

  /* ---------- Shared layout: brand, links, CA strip ---------- */
  $$("[data-logo]").forEach((n) => (n.innerHTML = window.Scoop.logo()));
  $$("[data-ticker]").forEach((n) => (n.textContent = "$" + C.ticker));
  $$("[data-labs]").forEach((n) => (n.textContent = C.labsName));
  $$("[data-link]").forEach((a) => {
    const u = safeUrl(C[a.dataset.link]);
    if (u) { a.href = u; a.target = "_blank"; a.rel = "noopener"; a.hidden = false; }
  });

  (function caStrip() {
    const caEl = $("[data-ca]"), copyBtn = $("[data-copy-ca]"), buy = $("[data-buy]"), exp = $("[data-explorer]");
    const ca = typeof C.ca === "string" && C.ca.trim() ? C.ca.trim() : null;
    if (!ca) {
      caEl.textContent = "launching today on Pons";
      copyBtn.disabled = true; copyBtn.setAttribute("aria-disabled", "true"); copyBtn.title = "Contract address not live yet";
      buy.removeAttribute("href"); buy.classList.add("is-disabled"); buy.setAttribute("aria-disabled", "true"); buy.title = "Available after launch";
      exp.hidden = true;
      return;
    }
    caEl.textContent = ca.length > 16 ? ca.slice(0, 8) + "…" + ca.slice(-6) : ca;
    caEl.title = ca;
    copyBtn.disabled = false; copyBtn.removeAttribute("aria-disabled");
    copyBtn.addEventListener("click", async () => toast((await copyText(ca)) ? "Contract address copied" : "Copy failed: select it manually"));
    const pons = safeUrl(C.ponsUrl);
    if (pons) {
      buy.href = pons; buy.target = "_blank"; buy.rel = "noopener"; buy.classList.remove("is-disabled"); buy.removeAttribute("aria-disabled"); buy.removeAttribute("role"); buy.title = "";
    } else buy.hidden = true;
    const ex = safeUrl(C.explorerUrl);
    if (ex) { exp.href = ex; exp.hidden = false; }
  })();

  /* ---------- Live strip: UTC clock + NYSE session (computed, not fetched) ---------- */
  const HOLIDAYS = new Set([
    "2026-01-01","2026-01-19","2026-02-16","2026-04-03","2026-05-25","2026-06-19","2026-07-03","2026-09-07","2026-11-26","2026-12-25",
    "2027-01-01","2027-01-18","2027-02-15","2027-03-26","2027-05-31","2027-06-18","2027-07-05","2027-09-06","2027-11-25","2027-12-24",
  ]);
  const EARLY_CLOSE = new Set(["2026-11-27","2026-12-24","2027-11-26"]); // 1:00 pm ET
  function nyParts(d) {
    const f = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23" });
    const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
    return { date: `${p.year}-${p.month}-${p.day}`, wd: p.weekday, mins: parseInt(p.hour, 10) * 60 + parseInt(p.minute, 10) };
  }
  function marketStatus(d) {
    const p = nyParts(d);
    if (p.wd === "Sat" || p.wd === "Sun") return { open: false, label: "Closed (weekend)" };
    if (HOLIDAYS.has(p.date)) return { open: false, label: "Closed (holiday)" };
    const close = EARLY_CLOSE.has(p.date) ? 13 * 60 : 16 * 60;
    if (p.mins >= 9 * 60 + 30 && p.mins < close) return { open: true, label: EARLY_CLOSE.has(p.date) ? "Open (early close 1pm ET)" : "Open" };
    if (p.mins >= 4 * 60 && p.mins < 9 * 60 + 30) return { open: false, label: "Pre-market" };
    const ahEnd = EARLY_CLOSE.has(p.date) ? 17 * 60 : 20 * 60; // post-market ends 5pm ET on early-close days
    if (p.mins >= close && p.mins < ahEnd) return { open: false, label: "After hours" };
    return { open: false, label: "Closed" };
  }
  const utcEl = $("[data-utc]"), mktEl = $("[data-market]");
  function tick() {
    const d = new Date();
    utcEl.textContent = d.toISOString().slice(11, 19) + " UTC";
    const m = marketStatus(d);
    mktEl.textContent = "";
    mktEl.append(el("span", { class: m.open ? "tag tag-yellow" : "tag tag-outline", text: m.label }));
  }
  tick(); setInterval(tick, 1000);

  function ago(iso) {
    const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
    if (s < 60) return "just now";
    if (s < 3600) return Math.round(s / 60) + " min ago";
    if (s < 86400) return Math.round(s / 3600) + " h ago";
    return Math.round(s / 86400) + " d ago";
  }
  function fmtTime(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return "";
    return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC", timeZoneName: "short" });
  }

  const deskEl = $("[data-desk]");
  async function health() {
    try {
      const r = await fetch(API + "/api/health", { cache: "no-store" });
      const h = await r.json();
      deskEl.textContent = "";
      const map = { live: ["tag tag-yellow", "Live: AI + market data"], template: ["tag tag-outline", "Live market data"], sample: ["tag tag-outline", "SAMPLE MODE"] };
      const [cls, txt] = map[h.mode] || ["tag tag-outline", "Online"];
      deskEl.append(el("span", { class: cls, text: txt }));
    } catch {
      deskEl.textContent = "offline";
    }
  }
  async function stats() {
    try {
      const r = await fetch(API + "/api/stats", { cache: "no-store" });
      const s = await r.json();
      if (typeof s.filed === "number" && s.filed > 0) {
        $("[data-stat-filed]").textContent = s.filed.toLocaleString("en-US");
        $("[data-stat-last]").textContent = s.lastFiledAt ? ago(s.lastFiledAt) : "-";
        $("[data-stats]").hidden = false;
      }
      if (s.lastFiledAt) {
        $("[data-last]").textContent = ago(s.lastFiledAt);
        $("[data-last-wrap]").hidden = false;
      }
    } catch {}
  }
  health(); stats();
  setInterval(() => { if (!document.hidden) stats(); }, 60_000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) stats(); });

  /* ---------- Mascot ---------- */
  const heroMascot = $("[data-mascot]");
  heroMascot.innerHTML = window.Scoop.svg();
  const speech = $("[data-speech]");
  function pose(name, line) {
    heroMascot.className = "mascot is-" + name;
    if (line) speech.textContent = line;
  }
  function miniMascot(name) {
    const m = el("div", { class: "mascot is-" + name });
    m.innerHTML = window.Scoop.svg({ title: "Scoop the newshound" });
    return m;
  }

  /* ---------- Search ---------- */
  const form = $("[data-form]"), input = $("[data-input]"), submit = $("[data-submit]"), out = $("[data-out]");
  const chipsEl = $("[data-chips]");
  CHIPS.forEach((t) => {
    const b = el("button", { type: "button", class: "chip", text: t });
    b.addEventListener("click", () => { input.value = t; run(t); });
    chipsEl.append(b);
  });
  input.addEventListener("input", () => {
    const v = input.value.toUpperCase().replace(/[^A-Z.\-]/g, "");
    if (v !== input.value) input.value = v;
  });
  form.addEventListener("submit", (e) => { e.preventDefault(); run(input.value); });

  const LOADING_LINES = ["Sniffing the tape…", "Digging through SEC filings…", "Checking the earnings calendar…", "Filing copy…", "Arguing with the editor…"];
  let inflight = null;

  async function run(raw) {
    const t = String(raw || "").trim().toUpperCase().replace(/^\$/, "");
    if (!TICKER_RE.test(t)) {
      showError("Not a ticker I recognize", "Type 1–6 letters, like NVDA, SPY or BRK.B.", "error");
      input.focus();
      return;
    }
    const url = new URL(location.href);
    url.searchParams.set("t", t);
    history.replaceState(null, "", url);

    if (inflight) inflight.abort();
    const ctrl = new AbortController();
    inflight = ctrl;
    showLoading(t);
    submit.disabled = true;
    try {
      const r = await fetch(API + "/api/brief?t=" + encodeURIComponent(t), { signal: ctrl.signal, cache: "no-store" });
      let body = null;
      try { body = await r.json(); } catch {}
      if (r.status === 429) return showError("Scoop is out of breath", (body && body.message) || "Too many requests. Wait a minute and try again.", "tired", t);
      if (!r.ok || !body || body.error) {
        const msg = (body && body.message) || "The wire is down. Try again in a moment.";
        return showError(r.status === 404 ? "No story on that ticker" : "Couldn't file that brief", msg, "error", r.status === 404 ? null : t);
      }
      renderBrief(body);
      setTimeout(stats, 1500); // let the Worker record the filing first
    } catch (e) {
      if (e.name === "AbortError") return;
      showError("Couldn't reach the newsroom", "Check your connection and try again.", "error", t);
    } finally {
      if (inflight === ctrl) { inflight = null; submit.disabled = false; }
    }
  }

  let loadTimer = null;
  function showLoading(t) {
    clearInterval(loadTimer);
    pose("loading", `On it. Sniffing out $${t}…`);
    out.textContent = "";
    const line = el("p", { class: "ticker-tape", text: LOADING_LINES[0] });
    out.append(el("div", { class: "loading-card", role: "status" }, miniMascot("loading"),
      el("div", null, el("h2", { text: `Filing a brief on $${t}` }), line, el("p", { text: "Usually a few seconds. Cached briefs are instant." }))));
    let i = 0;
    loadTimer = setInterval(() => { i = (i + 1) % LOADING_LINES.length; line.textContent = LOADING_LINES[i]; }, 1400);
    scrollToOut();
  }

  function showError(title, msg, kind, retryTicker) {
    clearInterval(loadTimer);
    pose(kind === "tired" ? "tired" : "error", kind === "tired" ? "Whew. Gimme a minute, chief." : "Ruff. That one didn't pan out.");
    out.textContent = "";
    const body = el("div", null, el("h2", { text: title }), el("p", { text: msg }));
    if (retryTicker) {
      const b = el("button", { type: "button", class: "btn btn-yellow btn-sm", text: "Try again" });
      b.addEventListener("click", () => run(retryTicker));
      body.append(b);
    }
    out.append(el("div", { class: "error-card", role: "alert" }, miniMascot(kind === "tired" ? "tired" : "error"), body));
    scrollToOut();
  }

  let deepLink = false;
  function scrollToOut() {
    const r = out.getBoundingClientRect();
    if (!(r.top > window.innerHeight * 0.75 || r.top < 0)) return;
    const smooth = !deepLink && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    out.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
  }

  /* ---------- Brief rendering ---------- */
  const usd = (n) => (typeof n === "number" && isFinite(n) ? "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "n/a");
  const pct = (n) => (typeof n === "number" && isFinite(n) ? (n > 0 ? "+" : "") + n.toFixed(2) + "%" : "n/a");

  // Highlight $amounts and percentages with <mark>, safely.
  function highlighted(text) {
    const frag = document.createDocumentFragment();
    const re = /([+\-−]?\$\d[\d,]*(?:\.\d+)?|[+\-−]?\d+(?:\.\d+)?%)/g;
    let last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) frag.append(text.slice(last, m.index));
      frag.append(el("mark", { text: m[0] }));
      last = m.index + m[0].length;
    }
    if (last < text.length) frag.append(text.slice(last));
    return frag;
  }

  function arrow(up) {
    const s = document.createElementNS(SVG_NS, "svg");
    s.setAttribute("viewBox", "0 0 16 16"); s.setAttribute("aria-hidden", "true");
    const p = document.createElementNS(SVG_NS, "path");
    p.setAttribute("d", up ? "M8 2 15 13H1z" : "M8 14 1 3h14z"); p.setAttribute("fill", "currentColor");
    s.append(p); return s;
  }
  function eyeIcon() {
    const s = document.createElementNS(SVG_NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true");
    s.innerHTML = '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" fill="#F5E663" stroke="#0E1530" stroke-width="2"/><circle cx="12" cy="12" r="3.2" fill="#0E1530"/>';
    return s;
  }

  function renderBrief(d) {
    clearInterval(loadTimer);
    const b = d.brief || {};
    const q = d.quote || {};
    const mode = d.mode;
    pose("done", mode === "sample" ? "That's a SAMPLE, chief. Real wire needs keys." : `Filed! Here's the brief on $${d.ticker}.`);
    setTimeout(() => { if (heroMascot.className.includes("is-done")) heroMascot.className = "mascot is-idle"; }, 1200);

    const stampCls = { live: "stamp stamp-live", template: "stamp stamp-template", sample: "stamp stamp-sample" }[mode] || "stamp";
    const stampTxt = { live: "AI brief", template: "Auto-template", sample: "SAMPLE DATA" }[mode] || mode;

    const art = el("article", { class: "brief", "aria-labelledby": "brief-h" });
    const dateline = new Date(d.generatedAt || Date.now());
    art.append(el("div", { class: "masthead" },
      el("span", { class: "masthead-name", text: "The Lowfloat Wire" }),
      el("span", { class: "masthead-date", text: isNaN(dateline) ? "" : dateline.toUTCString().replace(/:\d\d GMT$/, " UTC") })));

    const meta = el("div", { class: "brief-meta" },
      el("span", { class: stampCls, text: stampTxt }),
      el("span", { text: "$" + d.ticker }),
      el("span", { class: "co", text: [d.company && d.company.name, d.company && d.company.industry].filter(Boolean).join(" · ") }));
    if (d.cached) meta.append(el("span", { class: "co", text: "· cached " + ago(d.generatedAt) }));
    art.append(meta);

    if (mode === "sample") art.append(el("div", { class: "sample-banner", text: "SAMPLE DATA: NOT REAL PRICES OR NEWS" }));
    if (d.notice) art.append(el("p", { class: "notice", text: d.notice }));
    if (d.note) art.append(el("p", { class: "notice", text: d.note }));

    art.append(el("h2", { class: "headline", id: "brief-h", text: b.headline || `$${d.ticker}` }));
    if (b.dek) art.append(el("p", { class: "dek", text: b.dek }));

    // What the price did
    const up = (q.change || 0) >= 0;
    const price = el("section", null,
      el("h3", { text: "What the price did" }),
      el("div", { class: "price-line" },
        el("span", { class: "price-big", text: usd(q.price) }),
        el("span", { class: "move " + (up ? "up" : "down") }, arrow(up), `${pct(q.changePct)} (${up ? "+" : "−"}${usd(Math.abs(q.change || 0))})`)),
      el("p", null, highlighted(b.price_move || "")));
    const facts = el("dl", { class: "facts" });
    [["Open", q.open], ["High", q.high], ["Low", q.low], ["Prev close", q.prevClose]].forEach(([k, v]) => facts.append(el("div", null, el("dt", { text: k }), el("dd", { text: usd(v) }))));
    price.append(facts);
    if (q.asOf) price.append(el("p", { class: "asof", text: (mode === "sample" ? "Sample quote, " : "Quote as of ") + fmtTime(q.asOf) + (mode === "sample" ? " (illustrative)" : d.dataSource ? " · " + (d.dataSource === "Finnhub" ? "Finnhub" : "Robinhood market data") : "") }));

    // Drivers + watch
    const srcIds = new Set((d.sources || []).map((s) => s.id));
    const drivers = el("ol", { class: "drivers" });
    (b.drivers || []).forEach((x) => {
      const li = el("li", null, highlighted(x.point || ""));
      (x.source_ids || []).filter((id) => srcIds.has(id)).forEach((id) => {
        const s = (d.sources || []).find((z) => z.id === id);
        const href = s && safeUrl(s.url);
        li.append(" ", href ? el("a", { class: "cite", href: "#src-" + id, "aria-label": "Source " + id, text: String(id) }) : el("span", { class: "cite", text: String(id) }));
      });
      drivers.append(li);
    });
    const watch = el("ul", { class: "watch" });
    (b.watch || []).forEach((w) => { const li = el("li", null, highlighted(w)); li.prepend(eyeIcon()); watch.append(li); });

    art.append(el("div", { class: "cols" },
      el("div", { class: "col" }, price),
      el("div", { class: "col" },
        el("section", null, el("h3", { text: d.sourceKind === "filings" ? "What's on file" : "Likely drivers" }), drivers),
        el("section", null, el("h3", { text: "What to watch" }), watch))));

    // Sources
    if ((d.sources || []).length) {
      const ol = el("ol");
      d.sources.forEach((s) => {
        const href = safeUrl(s.url);
        const li = el("li", { id: "src-" + s.id });
        li.append(href ? el("a", { href, target: "_blank", rel: "noopener nofollow ugc", text: s.headline }) : el("span", { text: s.headline }));
        const bits = [s.source, s.datetime ? fmtTime(s.datetime) : null].filter(Boolean).join(" · ");
        if (bits) li.append(" ", el("span", { class: "src-meta", text: "(" + bits + ")" }));
        ol.append(li);
      });
      art.append(el("section", { class: "sources" }, el("h3", { text: mode === "sample" ? "Sources (sample)" : d.sourceKind === "filings" ? "Sources: SEC filings" : "Sources" }), ol));
    }

    // Footer
    const copyBtn = el("button", { type: "button", class: "btn btn-ink", text: "Copy brief" });
    copyBtn.addEventListener("click", async () => toast((await copyText(plainText(d))) ? "Brief copied" : "Copy failed"));
    const linkBtn = el("button", { type: "button", class: "btn btn-ghost", text: "Copy link" });
    linkBtn.addEventListener("click", async () => {
      const u = new URL(location.href); u.search = "?t=" + encodeURIComponent(d.ticker); u.hash = "";
      toast((await copyText(u.href)) ? "Link copied" : "Copy failed");
    });
    const metaBits = [
      mode === "live" ? `Written by ${d.model || "Claude"} from ${d.dataSource || "market data"}` : mode === "template" ? `Template brief from ${d.dataSource || "market data"} (no AI)` : "Bundled sample, no live data",
      d.generatedAt && mode !== "sample" ? "filed " + fmtTime(d.generatedAt) : null,
    ].filter(Boolean).join(" · ");
    art.append(el("div", { class: "brief-foot" },
      el("p", { class: "disclaimer", text: d.disclaimer || "Not financial advice." }),
      el("div", { class: "brief-actions" }, copyBtn, linkBtn),
      el("p", { class: "foot-meta", text: metaBits })));

    out.textContent = "";
    out.append(art);
    requestAnimationFrame(() => { scrollToOut(); deepLink = false; });
  }

  function plainText(d) {
    const b = d.brief || {};
    const lines = [];
    if (d.mode === "sample") lines.push("[SAMPLE DATA: not real prices or news]");
    lines.push(`$${d.ticker}: ${b.headline || ""}`);
    if (b.dek) lines.push(b.dek);
    lines.push("", "What the price did: " + (b.price_move || ""));
    lines.push("", d.sourceKind === "filings" ? "What's on file:" : "Likely drivers:");
    (b.drivers || []).forEach((x, i) => lines.push(`${i + 1}. ${x.point}`));
    lines.push("", "What to watch:");
    (b.watch || []).forEach((w) => lines.push(`- ${w}`));
    lines.push("", d.disclaimer || "Not financial advice.");
    return lines.join("\n");
  }

  /* ---------- Deep link ---------- */
  const qp = new URLSearchParams(location.search).get("t");
  if (qp) { deepLink = true; input.value = qp.toUpperCase().slice(0, 7); run(qp); }
})();
