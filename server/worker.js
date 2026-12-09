// Cloudflare Worker that keeps the Gemini API key off the device.
// The app posts { image, mimeType }; the worker adds the prompt and key and returns Gemini's response.
// Keep PROMPT in sync with src/services/gemini.ts.

const MODEL = 'gemini-4-hydrogen';
const geminiUrl = (model) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
const RETRYABLE = new Set([500, 503, 504]);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const MAX_BODY_BYTES = 6 * 1024 * 1024;
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);

const PROMPT = `You are a nutrition expert. Look at the photo and estimate the calories and macros of the food shown.
Identify each distinct food item, estimate its portion size from visual cues (plate, cutlery, hands, packaging), and give the nutrition for that portion.

Reply with ONLY a JSON object, no markdown, in exactly this shape:
{
  "isFood": boolean,
  "dishName": string,
  "items": [
    { "name": string, "portion": string, "calories": number, "protein": number, "carbs": number, "fat": number }
  ],
  "confidence": "low" | "medium" | "high",
  "notes": string
}
Rules:
- calories are kcal, protein/carbs/fat are grams, all for the portion shown (not per 100 g).
- If the image contains no edible food, set "isFood" to false and "items" to [].
- "notes" is one short sentence about assumptions or hidden ingredients (oil, sugar, sauces).`;

const json = (body, status, extraHeaders = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
  });

export default {
  async fetch(request, env) {
    // Native apps send no Origin header; only browsers need CORS, and only for the origin you allow.
    const origin = request.headers.get('Origin');
    const cors =
      origin && env.ALLOWED_ORIGIN && origin === env.ALLOWED_ORIGIN
        ? {
            'Access-Control-Allow-Origin': origin,
            'Access-Control-Allow-Methods': 'POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
          }
        : {};

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'POST') return json({ error: { message: 'Method not allowed' } }, 405, cors);
    if (origin && !cors['Access-Control-Allow-Origin']) {
      return json({ error: { message: 'Origin not allowed' } }, 403);
    }

    const declaredLength = Number(request.headers.get('Content-Length') ?? 0);
    if (declaredLength > MAX_BODY_BYTES) return json({ error: { message: 'Image too large' } }, 413, cors);

    let payload;
    try {
      const text = await request.text();
      if (text.length > MAX_BODY_BYTES) return json({ error: { message: 'Image too large' } }, 413, cors);
      payload = JSON.parse(text);
    } catch {
      return json({ error: { message: 'Invalid JSON' } }, 400, cors);
    }

    const { image, mimeType } = payload ?? {};
    if (typeof image !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(image) || !ALLOWED_MIME.has(mimeType)) {
      return json({ error: { message: 'Invalid image' } }, 400, cors);
    }

    const requestBody = JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: PROMPT }, { inline_data: { mime_type: mimeType, data: image } }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
    });

    // 503/500/504 mean the model is overloaded: retry it with backoff, then fall back to another model.
    const models = [MODEL, env.FALLBACK_MODEL].filter(Boolean);
    let upstream = null;
    outer: for (const model of models) {
      for (let attempt = 0; attempt < 2; attempt++) {
        if (attempt > 0) await sleep(800);
        try {
          upstream = await fetch(geminiUrl(model), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
            body: requestBody,
          });
        } catch {
          upstream = null;
          continue;
        }
        if (upstream.ok || !RETRYABLE.has(upstream.status)) break outer;
      }
    }

    if (!upstream) return json({ error: { message: 'Upstream unavailable' } }, 502, cors);

    // Upstream error details can mention the key or project, so only expose a generic message.
    if (!upstream.ok) {
      const status = upstream.status === 429 ? 429 : RETRYABLE.has(upstream.status) ? 503 : 502;
      return json({ error: { message: 'Analysis failed' } }, status, cors);
    }

    return new Response(upstream.body, {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...cors },
    });
  },
};
