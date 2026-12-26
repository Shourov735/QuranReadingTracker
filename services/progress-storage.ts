import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  isArabicProgress,
  isBanglaProgress,
  isReadingDays,
} from '../domain/data-validation';
import type {
  ArabicProgress,
  BanglaProgress,
  ReadingDays,
} from '../types/progress';
import {
  createDefaultArabicProgress,
  createDefaultBanglaProgress,
} from '../types/progress';

const ARABIC_PROGRESS_KEY = 'quran-reading-tracker:arabic-progress';
const BANGLA_PROGRESS_KEY = 'quran-reading-tracker:bangla-progress';
const READING_DAYS_KEY = 'quran-reading-tracker:reading-days';

export async function getArabicProgress(): Promise<ArabicProgress> {
  const stored = await readJson(ARABIC_PROGRESS_KEY);
  return isArabicProgress(stored) ? stored : createDefaultArabicProgress();
}

export async function setArabicProgress(progress: ArabicProgress): Promise<void> {
  await writeJson(ARABIC_PROGRESS_KEY, progress);
}

export async function getBanglaProgress(): Promise<BanglaProgress> {
  const stored = await readJson(BANGLA_PROGRESS_KEY);
  return isBanglaProgress(stored) ? stored : createDefaultBanglaProgress();
}

export async function setBanglaProgress(progress: BanglaProgress): Promise<void> {
  await writeJson(BANGLA_PROGRESS_KEY, progress);
}

export async function getReadingDays(): Promise<ReadingDays> {
  const stored = await readJson(READING_DAYS_KEY);
  return isReadingDays(stored) ? stored : {};
}

export async function setReadingDays(days: ReadingDays): Promise<void> {
  await writeJson(READING_DAYS_KEY, days);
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
