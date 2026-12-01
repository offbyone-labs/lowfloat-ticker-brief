// SAMPLE DATA. Served only when FINNHUB_KEY is not set.
// Every number and headline below is illustrative and NOT real market data.
// The front end stamps these briefs "SAMPLE DATA" in large type.

const SAMPLE_AS_OF = "2026-11-27T21:00:00.000Z";

function sample(ticker, name, industry, q, brief, sources) {
  return {
    ticker,
    company: { name, exchange: "SAMPLE", industry, marketCapM: null },
    quote: { ...q, asOf: SAMPLE_AS_OF },
    nextEarnings: null,
    sources: sources.map((s, i) => ({ id: i + 1, source: "Sample Wire", url: null, datetime: SAMPLE_AS_OF, summary: "", ...s })),
    brief,
  };
}

export const SAMPLES = {
  NVDA: sample(
    "NVDA", "NVIDIA Corp", "Semiconductors",
    { price: 100.0, change: 2.0, changePct: 2.04, high: 101.5, low: 97.8, open: 98.2, prevClose: 98.0 },
    {
      headline: "NVDA climbs 2% as chip names catch a bid",
      dek: "SAMPLE: an illustrative brief showing the format. These are not real prices.",
      price_move: "In this sample, NVDA closes at $100.00, up $2.00 (+2.04%) from a $98.00 previous close, after trading between $97.80 and $101.50.",
      drivers: [
        { point: "Sample driver: semiconductor stocks rise together, suggesting a sector-wide move rather than company news.", source_ids: [1] },
        { point: "Sample driver: a data-center spending headline gets attention in the feed.", source_ids: [2] },
      ],
      watch: [
        "Sample: whether the sector move holds into the next session.",
        "Sample: the next earnings date once the calendar lists it.",
      ],
    },
    [{ headline: "Sample headline: chip stocks move higher together" }, { headline: "Sample headline: data-center spending in focus" }],
  ),
  TSLA: sample(
    "TSLA", "Tesla Inc", "Automobiles",
    { price: 200.0, change: -6.0, changePct: -2.91, high: 207.0, low: 198.4, open: 205.5, prevClose: 206.0 },
    {
      headline: "TSLA slides 2.9% in a choppy session",
      dek: "SAMPLE: an illustrative brief showing the format. These are not real prices.",
      price_move: "In this sample, TSLA ends at $200.00, down $6.00 (-2.91%) from $206.00, after an open of $205.50 and a low of $198.40.",
      drivers: [
        { point: "Sample driver: a delivery-numbers headline leads the feed.", source_ids: [1] },
        { point: "Sample driver: no single clear catalyst, so treat the move as unexplained until more news lands.", source_ids: [] },
      ],
      watch: ["Sample: follow-up coverage on the delivery numbers.", "Sample: whether the stock reclaims the $205 open."],
    },
    [{ headline: "Sample headline: delivery numbers in focus" }],
  ),
  AAPL: sample(
    "AAPL", "Apple Inc", "Technology",
    { price: 150.0, change: 0.3, changePct: 0.2, high: 151.1, low: 149.2, open: 149.6, prevClose: 149.7 },
    {
      headline: "AAPL holds steady near $150",
      dek: "SAMPLE: an illustrative brief showing the format. These are not real prices.",
      price_move: "In this sample, AAPL finishes at $150.00, up $0.30 (+0.20%), inside a narrow $149.20–$151.10 range.",
      drivers: [{ point: "Sample driver: a quiet tape with no major company headlines.", source_ids: [] }],
      watch: ["Sample: product-cycle headlines.", "Sample: the next earnings date once the calendar lists it."],
    },
    [],
  ),
};
