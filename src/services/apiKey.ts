import type { Backend } from './gemini';
import { getApiKey } from './storage';

// Preferred for releases: a backend proxy that holds the Gemini key (see server/).
const PROXY_URL = process.env.EXPO_PUBLIC_PROXY_URL ?? '';

// Dev-only by default. Release builds strip the key because anything compiled into an app can be
// extracted by its users. Set EXPO_PUBLIC_EMBED_GEMINI_KEY=true to deliberately embed it anyway.
const EMBED_KEY = __DEV__ || process.env.EXPO_PUBLIC_EMBED_GEMINI_KEY === 'true';
const DEV_API_KEY = EMBED_KEY ? (process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '') : '';

// True when users never need to enter their own key.
export const hasBuiltInApiKey = PROXY_URL.length > 0 || DEV_API_KEY.length > 0;

export async function resolveBackend(): Promise<Backend | null> {
  if (PROXY_URL) return { kind: 'proxy', url: PROXY_URL };
  if (DEV_API_KEY) return { kind: 'direct', apiKey: DEV_API_KEY };
  const apiKey = await getApiKey();
  return apiKey ? { kind: 'direct', apiKey } : null;
}
