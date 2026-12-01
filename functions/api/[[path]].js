// Pages Function: forwards /api/* on the site's own origin to the API Worker
// through a service binding (env.API). The Worker has no public URL of its own.
export async function onRequest({ request, env }) {
  if (!env.API) {
    return new Response(JSON.stringify({ error: "unavailable", message: "The newsroom API is not connected." }), {
      status: 503,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  const url = new URL(request.url);
  const headers = new Headers(request.headers);
  // Always overwrite: the visitor's real IP as Cloudflare saw it, used for per-IP limits.
  headers.set("X-LF-Client-IP", request.headers.get("CF-Connecting-IP") || "");
  const upstream = new Request("https://api.internal" + url.pathname + url.search, {
    method: request.method === "HEAD" ? "HEAD" : request.method === "OPTIONS" ? "OPTIONS" : "GET",
    headers,
  });
  return env.API.fetch(upstream);
}
