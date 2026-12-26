import AsyncStorage from '@react-native-async-storage/async-storage';
import { isHistoryEntry } from '../domain/data-validation';
import type { HistoryEntry } from '../types/history';

const HISTORY_KEY = 'quran-reading-tracker:history';

export async function getHistoryEntries(): Promise<HistoryEntry[]> {
  const stored = await readStoredEntries();
  return stored
    .map((entry) => ({
      ...entry,
      createdAt: entry.createdAt || new Date(`${entry.date}T00:00:00`).toISOString(),
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function appendHistoryEntry(entry: HistoryEntry): Promise<void> {
  const entries = await readStoredEntries();
  entries.push(entry);
  await writeJson(HISTORY_KEY, entries);
}

export async function setHistoryEntries(entries: HistoryEntry[]): Promise<void> {
  await writeJson(HISTORY_KEY, entries);
}

export async function deleteHistoryEntry(id: string): Promise<void> {
  const entries = await readStoredEntries();
  const next = entries.filter((entry) => entry.id !== id);
  await writeJson(HISTORY_KEY, next);
}

export async function clearAllHistory(): Promise<void> {
  await writeJson(HISTORY_KEY, []);
}

export async function getLatestEntryForTrack(track: 'arabic' | 'bangla'): Promise<HistoryEntry | null> {
  const entries = await getHistoryEntries();
  return entries.find((entry) => entry.track === track) || null;
}

async function readStoredEntries(): Promise<HistoryEntry[]> {
  const stored = await readJson(HISTORY_KEY);
  return Array.isArray(stored) && stored.every(isHistoryEntry) ? stored : [];
}

async function readJson(key: string): Promise<unknown> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw === null) {
      return null;
    }
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}
