import { Directory, File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';

import type { Analysis, HistoryEntry } from '@/types';

const API_KEY = 'gemini_api_key';
const MAX_ENTRIES = 100;
const unsaved = new Map<string, HistoryEntry>();

const historyFile = () => new File(Paths.document, 'history.json');
const imagesDir = () => new Directory(Paths.document, 'meals');

export const getApiKey = () => SecureStore.getItemAsync(API_KEY);
export const saveApiKey = (key: string) => SecureStore.setItemAsync(API_KEY, key.trim());
export const clearApiKey = () => SecureStore.deleteItemAsync(API_KEY);

export async function getHistory(): Promise<HistoryEntry[]> {
  try {
    const file = historyFile();
    if (!file.exists) return [];
    const parsed = JSON.parse(await file.text());
    return Array.isArray(parsed) ? (parsed as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

async function writeHistory(entries: HistoryEntry[]) {
  const file = historyFile();
  if (!file.exists) file.create();
  await file.write(JSON.stringify(entries));
}

function deleteImage(uri: string) {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // The image is already gone; nothing to clean up.
  }
}

export async function addHistoryEntry(sourceUri: string, analysis: Analysis): Promise<HistoryEntry> {
  const id = `${Date.now()}`;
  let imageUri = sourceUri;

  // Picker output lives in the cache, which the OS may clear, so keep a durable copy.
  try {
    const dir = imagesDir();
    if (!dir.exists) dir.create({ intermediates: true });
    const target = new File(dir, `${id}.jpg`);
    await new File(sourceUri).copy(target);
    imageUri = target.uri;
  } catch {
    // Fall back to the original URI if copying fails.
  }

  const entry: HistoryEntry = { id, createdAt: Date.now(), imageUri, analysis };
  const entries = [entry, ...(await getHistory())];
  entries.slice(MAX_ENTRIES).forEach((old) => deleteImage(old.imageUri));
  try {
    await writeHistory(entries.slice(0, MAX_ENTRIES));
  } catch (error) {
    // Still show this result even if it can't be persisted.
    console.warn('Could not save history', error);
    unsaved.set(id, entry);
  }
  return entry;
}

export async function getHistoryEntry(id: string): Promise<HistoryEntry | undefined> {
  return (await getHistory()).find((entry) => entry.id === id) ?? unsaved.get(id);
}

export async function deleteHistoryEntry(id: string) {
  const entries = await getHistory();
  const removed = entries.find((entry) => entry.id === id);
  if (removed) deleteImage(removed.imageUri);
  await writeHistory(entries.filter((entry) => entry.id !== id));
}

export async function clearHistory() {
  (await getHistory()).forEach((entry) => deleteImage(entry.imageUri));
  await writeHistory([]);
}
