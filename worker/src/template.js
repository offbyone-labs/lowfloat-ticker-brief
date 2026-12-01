// Rule-written brief built only from real numbers + real headlines or SEC filings.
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
  const filings = data.sourceKind === "filings";
  const noSec = filings && data.secCovered === false;
  const dek = `${dekBits.join(", ")}: the latest session in numbers${noSec ? "" : `, plus ${filings ? "the company's recent SEC filings" : "the headlines in our feed"}`}.`;

  const ok = (n) => typeof n === "number" && isFinite(n);
  let price_move =
    `${ticker} last traded at ${fmtUsd(q.price)} in the regular session, ${fmtPct(q.changePct)} (${q.change >= 0 ? "+" : ""}${fmtUsd(q.change).replace("$-", "-$")}) ` +
    `against a previous close of ${fmtUsd(q.prevClose)}.`;
  if (ok(q.open) && ok(q.low) && ok(q.high)) price_move += ` The session opened at ${fmtUsd(q.open)} and ranged ${fmtUsd(q.low)} to ${fmtUsd(q.high)}.`;
  if (ok(q.extendedPrice)) price_move += ` Last extended-hours trade: ${fmtUsd(q.extendedPrice)}.`;

  const drivers = sources.slice(0, 3).map((s) => ({
    point: filings
      ? `On file with the SEC: ${s.headline} (${(s.summary || "").replace(/\.$/, "").toLowerCase() || "recent"}).`
      : `In the news: "${s.headline}"${s.source ? ` (${s.source})` : ""}.`,
    source_ids: [s.id],
  }));
  if (filings) {
    if (!drivers.length) {
      drivers.push(noSec
        ? { point: "No SEC filer matches this ticker (common for ETFs and funds), so company filings aren't covered here.", source_ids: [] }
        : data.newsAvailable === false
        ? { point: "SEC EDGAR didn't respond for this brief, so recent company filings aren't covered here. Try again in a few minutes.", source_ids: [] }
        : { point: `No new company filings (8-K, 10-Q, 10-K) in the last ${data.filingWindowDays || 30} days, so nothing on file explains the move. It may be market- or sector-wide.`, source_ids: [] });
    }
    drivers.push({ point: "Note: this brief reads SEC filings, not news articles, so a move driven by headlines or the wider market won't show up here.", source_ids: [] });
  } else if (!drivers.length) {
    drivers.push(data.newsAvailable === false
      ? { point: "Our news feed didn't respond for this brief, so the drivers aren't covered here. Try again in a few minutes.", source_ids: [] }
      : { point: "No company-specific headlines in the last 7 days in our news feed. The move may be market- or sector-wide.", source_ids: [] });
  }

  const watch = [];
  if (nextEarnings) watch.push(`Next earnings date on the calendar: ${nextEarnings.date}${nextEarnings.hour === "bmo" ? " (before market open)" : nextEarnings.hour === "amc" ? " (after market close)" : ""}.`);
  if (ok(q.low) && ok(q.high)) watch.push(`How the stock trades against today's ${fmtUsd(q.low)}–${fmtUsd(q.high)} range in the next session.`);
  else watch.push(`How the stock trades against its ${fmtUsd(q.prevClose)} previous close in the next session.`);
  watch.push(filings ? "New 8-K filings or company news that could explain the move." : "New company headlines or filings that could explain the move.");

  return { headline, dek, price_move, drivers, watch };
}
