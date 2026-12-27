import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import {
  isValidSurahContent,
  parseSurahResponse,
} from '../domain/translation-logic';
import type { SurahContent, TranslationKey } from '../types/translation';
import {
  DEFAULT_TRANSLATION_KEY,
  isTranslationKey,
} from '../types/translation';

const TRANSLATION_PREFERENCE_KEY = 'quran-reading-tracker:translation-preference';
const QURANENC_API_BASE = 'https://quranenc.com/api/v1';

export type SurahContentResult =
  | { success: true; content: SurahContent; fromCache: boolean }
  | { success: false; error: string };

export async function getTranslationPreference(): Promise<TranslationKey> {
  try {
    const stored = await AsyncStorage.getItem(TRANSLATION_PREFERENCE_KEY);
    return isTranslationKey(stored) ? stored : DEFAULT_TRANSLATION_KEY;
  } catch {
    return DEFAULT_TRANSLATION_KEY;
  }
}

export async function setTranslationPreference(key: TranslationKey): Promise<void> {
  await AsyncStorage.setItem(TRANSLATION_PREFERENCE_KEY, key);
}

export async function getSurahContent(
  translationKey: TranslationKey,
  surah: number,
): Promise<SurahContentResult> {
  const cached = await readCachedSurah(translationKey, surah);
  if (cached !== null) {
    return { success: true, content: cached, fromCache: true };
  }
  return fetchAndCacheSurah(translationKey, surah);
}

export async function refreshSurahContent(
  translationKey: TranslationKey,
  surah: number,
): Promise<SurahContentResult> {
  const fresh = await fetchAndCacheSurah(translationKey, surah);
  if (fresh.success) {
    return fresh;
  }
  const cached = await readCachedSurah(translationKey, surah);
  if (cached !== null) {
    return { success: true, content: cached, fromCache: true };
  }
  return fresh;
}

async function fetchAndCacheSurah(
  translationKey: TranslationKey,
  surah: number,
): Promise<SurahContentResult> {
  let payload: unknown;
  try {
    const response = await fetch(
      `${QURANENC_API_BASE}/translation/sura/${translationKey}/${surah}`,
    );
    if (!response.ok) {
      return {
        success: false,
        error: `QuranEnc returned HTTP ${response.status}. Please try again later.`,
      };
    }
    payload = await response.json();
  } catch {
    return {
      success: false,
      error:
        'Could not download this surah. Check your internet connection and try again. ' +
        'Your reading progress is unaffected.',
    };
  }
  const content = parseSurahResponse(translationKey, surah, payload);
  if (content === null) {
    return {
      success: false,
      error: 'QuranEnc returned unexpected data for this surah. Nothing was saved.',
    };
  }
  await writeCachedSurah(content).catch(() => undefined);
  return { success: true, content, fromCache: false };
}

function cacheFileUri(translationKey: TranslationKey, surah: number): string | null {
  const base = FileSystem.documentDirectory;
  if (!base) {
    return null;
  }
  return `${base}quranenc/${translationKey}/${surah}.json`;
}

async function readCachedSurah(
  translationKey: TranslationKey,
  surah: number,
): Promise<SurahContent | null> {
  const uri = cacheFileUri(translationKey, surah);
  if (uri === null) {
    return null;
  }
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists) {
      return null;
    }
    const raw = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.UTF8,
    });
    const parsed: unknown = JSON.parse(raw);
    return isValidSurahContent(parsed, translationKey, surah) ? parsed : null;
  } catch {
    return null;
  }
}

async function writeCachedSurah(content: SurahContent): Promise<void> {
  const uri = cacheFileUri(content.translationKey, content.surah);
  if (uri === null) {
    return;
  }
  const directory = uri.slice(0, uri.lastIndexOf('/'));
  await FileSystem.makeDirectoryAsync(directory, { intermediates: true }).catch(
    () => undefined,
  );
  await FileSystem.writeAsStringAsync(uri, JSON.stringify(content), {
    encoding: FileSystem.EncodingType.UTF8,
  });
}
