// Collapse IPv6 to its /64 prefix so one host can't rotate addresses to dodge limits.
export function clientKey(ip) {
  if (!ip || !ip.includes(":")) return ip || "local";
  let [head, tail = ""] = ip.split("::");
  const h = head ? head.split(":") : [];
  const t = tail ? tail.split(":") : [];
  const full = ip.includes("::") ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill("0"), ...t] : h;
  return full.slice(0, 4).map((x) => (x || "0").toLowerCase().replace(/^0+(?=.)/, "")).join(":") + "::/64";
}
