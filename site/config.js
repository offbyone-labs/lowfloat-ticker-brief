// ONE place for launch-day values. Launch morning: set ca + ponsUrl (+ explorerUrl), redeploy.
// Links left as null are hidden on the page (never shown as dead links).
window.COIN = {
  ticker: "SCOOP",          // coin ticker shown in the CA strip and footer (no $)
  ca: null,                 // contract address on Robinhood Chain; null = "launching today on Pons"
  ponsUrl: null,            // the coin's page on ponsfamily.com
  explorerUrl: null,        // block-explorer link for the CA
  apiBase: "",              // "" = same origin (/api is proxied to the Worker); or a full URL for local dev
  githubUrl: "https://github.com/offbyone-labs/lowfloat-ticker-brief", // public repo URL
  xUrl: "https://x.com/LowFloatLabs", // X / Twitter profile URL
  labsName: "Lowfloat Labs",
};
