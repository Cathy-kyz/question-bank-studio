// Cloudflare Worker: 問AI の共用 Gemini キーを預かる中継。
// ・Gemini の API キーはこの Worker の Secret（GEMINI_API_KEY）にだけ置く。ブラウザーには渡らない。
// ・呼び出せるのは、Neon にログイン済みのユーザーだけ。送られてきた JWT を Neon Data API に試し打ちして、通れば本人と見なす。
// ・Origin は ALLOWED_ORIGIN（例：https://cathy-kyz.github.io）だけを許可。
const MODEL_RE = /^gemini-[a-z0-9.\-]+$/;
const MAX_CHARS = 40000;

const cors = (env, origin) => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin"
});
const json = (status, body, headers) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

export default {
  async fetch(request, env) {
    const allowed = (env.ALLOWED_ORIGIN || "").split(",").map((item) => item.trim()).filter(Boolean);
    const origin = request.headers.get("Origin") || "";
    const originOk = allowed.includes(origin);
    const headers = cors(env, originOk ? origin : allowed[0] || "null");
    if (request.method === "OPTIONS") return new Response(null, { status: originOk ? 204 : 403, headers });
    if (request.method !== "POST") return json(405, { error: "POST only" }, headers);
    if (!originOk) return json(403, { error: "origin not allowed" }, headers);

    const bearer = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!bearer) return json(401, { error: "sign in first" }, headers);
    const check = await fetch(`${env.DATA_API_URL.replace(/\/$/, "")}/user_progress?select=user_id&limit=1`, { headers: { Authorization: `Bearer ${bearer}` } });
    if (!check.ok) return json(401, { error: "invalid or expired login" }, headers);

    let payload;
    try { payload = await request.json(); } catch { return json(400, { error: "bad json" }, headers); }
    const contents = payload?.contents;
    if (!Array.isArray(contents) || !contents.length || JSON.stringify(contents).length > MAX_CHARS) return json(400, { error: "bad contents" }, headers);
    const model = MODEL_RE.test(payload?.model || "") ? payload.model : env.MODEL || "gemini-flash-latest";
    const generationConfig = { maxOutputTokens: 1200, ...(payload?.generationConfig?.thinkingConfig ? { thinkingConfig: { thinkingBudget: 0 } } : {}) };

    const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({ contents, generationConfig })
    });
    return new Response(upstream.body, { status: upstream.status, headers: { ...headers, "Content-Type": upstream.headers.get("Content-Type") || "application/json" } });
  }
};
