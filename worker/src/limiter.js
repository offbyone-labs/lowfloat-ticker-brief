// Strongly consistent per-IP rate limiter: one Durable Object instance per IP.
// Sliding 60s windows held in memory, plus a per-UTC-day cap on fresh briefs kept in storage.
import { DurableObject } from "cloudflare:workers";

const WINDOW_MS = 60_000;

export class IpLimiter extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.hits = { all: [], fresh: [] };
  }

  // kind: "all" | "fresh". Returns { ok, retryAfter, reason }.
  async hit(kind, perMinute, perDay) {
    const now = Date.now();
    const arr = (this.hits[kind] = (this.hits[kind] || []).filter((t) => now - t < WINDOW_MS));
    if (arr.length >= perMinute) {
      return { ok: false, retryAfter: Math.max(1, Math.ceil((arr[0] + WINDOW_MS - now) / 1000)), reason: "minute" };
    }
    if (perDay) {
      const day = new Date(now).toISOString().slice(0, 10);
      const rec = (await this.ctx.storage.get("day")) || { day, n: 0 };
      if (rec.day !== day) { rec.day = day; rec.n = 0; }
      if (rec.n >= perDay) return { ok: false, retryAfter: 3600, reason: "day" };
      rec.n += 1;
      await this.ctx.storage.put("day", rec);
    }
    arr.push(now);
    return { ok: true, retryAfter: 0, reason: null };
  }
}

// Global newsroom counters for the UTC day: one Durable Object instance ("desk").
// DO methods run one at a time, so check-then-increment is atomic (unlike KV).
export class DeskCounter extends DurableObject {
  async load() {
    const day = new Date().toISOString().slice(0, 10);
    let s = await this.ctx.storage.get("stats");
    if (!s || s.day !== day) s = { day, filed: 0, ai: 0, lastFiledAt: null };
    return s;
  }

  // Reserve one AI-written brief against the daily cap BEFORE calling the model.
  async reserveAi(cap) {
    const s = await this.load();
    if (s.ai >= cap) return false;
    s.ai += 1;
    await this.ctx.storage.put("stats", s);
    return true;
  }

  // Give a slot back when the AI call failed before any tokens were billed (auth, network, 429/5xx).
  async releaseAi() {
    const s = await this.load();
    if (s.ai > 0) s.ai -= 1;
    await this.ctx.storage.put("stats", s);
  }

  async recordFiled() {
    const s = await this.load();
    s.filed += 1;
    s.lastFiledAt = new Date().toISOString();
    await this.ctx.storage.put("stats", s);
    return s;
  }

  async stats() {
    return this.load();
  }
}
