// Pages Function: forwards /api/* on the site's own origin to the API Worker
// through a service binding (env.API). The Worker has no public URL of its own.
const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };

export async function onRequest({ request, env }) {
  const method = request.method;
  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    return new Response(JSON.stringify({ error: "method_not_allowed", message: "Use GET." }), {
      status: 405,
      headers: { ...JSON_HEADERS, Allow: "GET, HEAD, OPTIONS" },
    });
  }
  if (!env.API) {
    return new Response(JSON.stringify({ error: "unavailable", message: "The newsroom API is not connected." }), {
      status: 503,
      headers: JSON_HEADERS,
    });
  }
  const url = new URL(request.url);
  const headers = new Headers(request.headers);
  // Always overwrite: the visitor's real IP as Cloudflare saw it, used for per-IP limits.
  headers.set("X-LF-Client-IP", request.headers.get("CF-Connecting-IP") || "");
  const upstream = new Request("https://api.internal" + url.pathname + url.search, {
    method: method === "OPTIONS" ? "OPTIONS" : "GET", // HEAD is answered as GET without a body
    headers,
  });
  const res = await env.API.fetch(upstream);
  if (method === "HEAD") return new Response(null, { status: res.status, headers: res.headers });
  return res;
}
