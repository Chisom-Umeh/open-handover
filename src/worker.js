const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS, HEAD",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

function withCors(response) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(CORS)) {
    headers.set(key, value);
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      return withCors(new Response("Method not allowed", { status: 405 }));
    }
    const url = new URL(request.url);
    // Peer URLs end in the network name, without a trailing file suffix.
    if (url.pathname === "/agents/open_handover" || url.pathname === "/agents/open_handover/") {
      const manifest = new URL("/agents/agent-manifest.json", url.origin);
      return withCors(Response.redirect(manifest, 302));
    }
    const assetRequest = new Request(request);
    const response = await env.ASSETS.fetch(assetRequest);
    return withCors(response);
  },
};
