// Rule-written brief built only from real numbers + real headlines.
// Used when no AI key is set, the daily AI cap is hit, or the AI call fails.

export function fmtUsd(n) {
  if (typeof n !== "number" || !isFinite(n)) return "n/a";
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function fmtPct(n) {
  if (typeof n !== "number" || !isFinite(n)) return "n/a";
  return (n > 0 ? "+" : "") + n.toFixed(2) + "%";
}

export function templateBrief(data) {
  const { ticker, company, quote: q, sources, nextEarnings } = data;
  const pct = q.changePct ?? 0;
  const abs = Math.abs(pct);
  let verb;
  if (abs < 0.25) verb = "holds steady";
  else if (pct > 0) verb = abs >= 3 ? "jumps" : abs >= 1 ? "climbs" : "edges up";
  else verb = abs >= 3 ? "drops" : abs >= 1 ? "slides" : "dips";

  const headline = abs < 0.25
    ? `${ticker} ${verb} near ${fmtUsd(q.price)}`
    : `${ticker} ${verb} ${abs.toFixed(1)}% to ${fmtUsd(q.price)}`;

  const dekBits = [company.name];
  if (company.industry) dekBits.push(company.industry.toLowerCase());
  const dek = `${dekBits.join(", ")}: the latest session in numbers, plus the headlines in our feed.`;

  const price_move =
    `${ticker} last traded at ${fmtUsd(q.price)}, ${fmtPct(q.changePct)} (${q.change >= 0 ? "+" : ""}${fmtUsd(q.change).replace("$-", "-$")}) ` +
    `against a previous close of ${fmtUsd(q.prevClose)}. The session opened at ${fmtUsd(q.open)} and ranged ${fmtUsd(q.low)} to ${fmtUsd(q.high)}.`;

  const drivers = sources.slice(0, 3).map((s) => ({
    point: `In the news: "${s.headline}"${s.source ? ` (${s.source})` : ""}.`,
    source_ids: [s.id],
  }));
  if (!drivers.length) {
    drivers.push(data.newsAvailable === false
      ? { point: "Our news feed didn't respond for this brief, so the drivers aren't covered here. Try again in a few minutes.", source_ids: [] }
      : { point: "No company-specific headlines in the last 7 days in our news feed. The move may be market- or sector-wide.", source_ids: [] });
  }

  const watch = [];
  if (nextEarnings) watch.push(`Next earnings date on the calendar: ${nextEarnings.date}${nextEarnings.hour === "bmo" ? " (before market open)" : nextEarnings.hour === "amc" ? " (after market close)" : ""}.`);
  watch.push(`How the stock trades against today's ${fmtUsd(q.low)}–${fmtUsd(q.high)} range in the next session.`);
  watch.push("New company headlines or filings that could explain the move.");

  return { headline, dek, price_move, drivers, watch };
}
