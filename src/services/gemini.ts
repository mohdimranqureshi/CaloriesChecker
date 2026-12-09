import type { Analysis, Confidence, FoodItem } from '@/types';

const MODEL = 'gemini-4-hydrogen';
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
const TIMEOUT_MS = 60_000;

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

export class AnalysisError extends Error {}

type GeminiPart = { text?: string; thought?: boolean };
type GeminiResponse = {
  candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  error?: { message?: string };
};

const num = (value: unknown) => {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
};

const str = (value: unknown, fallback = '') =>
  typeof value === 'string' && value.trim() ? value.trim() : fallback;

function extractJson(text: string): unknown {
  const cleaned = text.replace(/```(?:json)?/gi, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) throw new AnalysisError('The AI response was not understood. Please try again.');
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    throw new AnalysisError('The AI response was not understood. Please try again.');
  }
}

function toAnalysis(raw: unknown): Analysis {
  const data = (raw ?? {}) as Record<string, unknown>;
  const rawItems = Array.isArray(data.items) ? data.items : [];

  if (data.isFood === false || rawItems.length === 0) {
    throw new AnalysisError("We couldn't find any food in this picture. Try a clearer, closer photo.");
  }

  const items: FoodItem[] = rawItems.map((entry) => {
    const item = (entry ?? {}) as Record<string, unknown>;
    return {
      name: str(item.name, 'Food item'),
      portion: str(item.portion, '1 serving'),
      calories: num(item.calories),
      protein: num(item.protein),
      carbs: num(item.carbs),
      fat: num(item.fat),
    };
  });

  const sum = (key: 'calories' | 'protein' | 'carbs' | 'fat') =>
    items.reduce((total, item) => total + item[key], 0);

  const confidence: Confidence =
    data.confidence === 'high' || data.confidence === 'low' ? data.confidence : 'medium';

  return {
    dishName: str(data.dishName, items[0].name),
    items,
    totalCalories: sum('calories'),
    totalProtein: sum('protein'),
    totalCarbs: sum('carbs'),
    totalFat: sum('fat'),
    confidence,
    notes: str(data.notes),
  };
}

export type Backend = { kind: 'direct'; apiKey: string } | { kind: 'proxy'; url: string };

function buildRequest(backend: Backend, base64: string, mimeType: string): { url: string; init: RequestInit } {
  if (backend.kind === 'proxy') {
    // The proxy owns the API key and the prompt, so it only accepts the image.
    return {
      url: backend.url,
      init: {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64, mimeType }),
      },
    };
  }
  return {
    url: ENDPOINT,
    init: {
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': backend.apiKey },
      body: JSON.stringify({
        contents: [
          { role: 'user', parts: [{ text: PROMPT }, { inline_data: { mime_type: mimeType, data: base64 } }] },
        ],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
      }),
    },
  };
}

export async function analyzeFood(base64: string, mimeType: string, backend: Backend): Promise<Analysis> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const { url, init } = buildRequest(backend, base64, mimeType);

  let response: Response;
  try {
    response = await fetch(url, { ...init, method: 'POST', signal: controller.signal });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new AnalysisError('The request timed out. Check your connection and try again.');
    }
    throw new AnalysisError('Network error. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }

  const body = (await response.json().catch(() => ({}))) as GeminiResponse;

  if (!response.ok) {
    if (response.status === 400 || response.status === 401 || response.status === 403) {
      throw new AnalysisError(
        backend.kind === 'direct'
          ? (body.error?.message ?? 'The API key was rejected. Check it in Settings.')
          : 'The analysis service rejected this request. Please try again later.',
      );
    }
    if (response.status === 429) {
      throw new AnalysisError('Rate limit reached. Please wait a moment and try again.');
    }
    if (response.status === 500 || response.status === 503 || response.status === 504) {
      throw new AnalysisError('The AI service is busy right now. Please try again in a few seconds.');
    }
    throw new AnalysisError(body.error?.message ?? `Request failed (${response.status}).`);
  }

  if (body.promptFeedback?.blockReason) {
    throw new AnalysisError('This image could not be analyzed. Try a different photo.');
  }

  const text = body.candidates?.[0]?.content?.parts
    ?.filter((part) => !part.thought && part.text)
    .map((part) => part.text)
    .join('');
  if (!text) throw new AnalysisError('The AI returned an empty response. Please try again.');

  return toAnalysis(extractJson(text));
}
