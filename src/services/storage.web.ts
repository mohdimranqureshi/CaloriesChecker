import type { Analysis, HistoryEntry } from '@/types';

// Web fallback: SecureStore and FileSystem are native-only, so use localStorage.
const API_KEY = 'gemini_api_key';
const HISTORY_KEY = 'caloriecheck_history';
const MAX_ENTRIES = 50;

export const getApiKey = async () => localStorage.getItem(API_KEY);
export const saveApiKey = async (key: string) => localStorage.setItem(API_KEY, key.trim());
export const clearApiKey = async () => localStorage.removeItem(API_KEY);

export async function getHistory(): Promise<HistoryEntry[]> {
  try {
    const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]');
    return Array.isArray(parsed) ? (parsed as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

function writeHistory(entries: HistoryEntry[]) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(entries));
}

// Blob URLs die on reload, so keep a small data URL instead.
async function toDataUrl(uri: string): Promise<string> {
  if (uri.startsWith('data:')) return uri;
  const blob = await (await fetch(uri)).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function addHistoryEntry(sourceUri: string, analysis: Analysis): Promise<HistoryEntry> {
  let imageUri = sourceUri;
  try {
    imageUri = await toDataUrl(sourceUri);
  } catch {
    // Keep the original URI if it can't be read.
  }

  const entry: HistoryEntry = { id: `${Date.now()}`, createdAt: Date.now(), imageUri, analysis };
  let entries = [entry, ...(await getHistory())].slice(0, MAX_ENTRIES);

  // localStorage is small; drop the oldest scans until the write fits.
  while (entries.length > 0) {
    try {
      writeHistory(entries);
      break;
    } catch {
      entries = entries.slice(0, -1);
    }
  }
  return entry;
}

export async function getHistoryEntry(id: string): Promise<HistoryEntry | undefined> {
  return (await getHistory()).find((entry) => entry.id === id);
}

export async function deleteHistoryEntry(id: string) {
  writeHistory((await getHistory()).filter((entry) => entry.id !== id));
}

export async function clearHistory() {
  writeHistory([]);
}
