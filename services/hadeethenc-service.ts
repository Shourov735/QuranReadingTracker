import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  dailyHadithIndex,
  isDailyHadith,
  parseHadithListFirstId,
  parseHadithListMeta,
  parseHadithResponse,
} from '../domain/hadith-logic';
import type { DailyHadith } from '../types/hadith';

const HADEETHENC_API_BASE = 'https://hadeethenc.com/api/v1';
const DAILY_HADITH_CATEGORY_ID = 5;
const CACHE_KEY_PREFIX = 'quran-reading-tracker:daily-hadith:';

export type DailyHadithResult =
  | { success: true; hadith: DailyHadith; fromCache: boolean }
  | { success: false; error: string };

export async function getDailyHadith(dateKey: string): Promise<DailyHadithResult> {
  const cached = await readCachedHadith(dateKey);
  if (cached !== null) {
    return { success: true, hadith: cached, fromCache: true };
  }
  try {
    const listUrl = (page: number) =>
      `${HADEETHENC_API_BASE}/hadeeths/list/?language=bn&category_id=${DAILY_HADITH_CATEGORY_ID}&page=${page}&per_page=1`;
    const metaResponse = await fetch(listUrl(1));
    if (!metaResponse.ok) {
      return failure(metaResponse.status);
    }
    const meta = parseHadithListMeta(await metaResponse.json());
    if (meta === null) {
      return { success: false, error: 'HadeethEnc returned unexpected data.' };
    }
    const page = dailyHadithIndex(dateKey, meta.totalItems) + 1;
    const listResponse = await fetch(listUrl(page));
    if (!listResponse.ok) {
      return failure(listResponse.status);
    }
    const hadithId = parseHadithListFirstId(await listResponse.json());
    if (hadithId === null) {
      return { success: false, error: 'HadeethEnc returned unexpected data.' };
    }
    const oneResponse = await fetch(
      `${HADEETHENC_API_BASE}/hadeeths/one/?language=bn&id=${hadithId}`,
    );
    if (!oneResponse.ok) {
      return failure(oneResponse.status);
    }
    const hadith = parseHadithResponse(await oneResponse.json(), dateKey);
    if (hadith === null) {
      return { success: false, error: 'HadeethEnc returned unexpected data.' };
    }
    await AsyncStorage.setItem(
      `${CACHE_KEY_PREFIX}${dateKey}`,
      JSON.stringify(hadith),
    ).catch(() => undefined);
    return { success: true, hadith, fromCache: false };
  } catch {
    return {
      success: false,
      error: 'Could not load today\'s hadith. Check your internet connection.',
    };
  }
}

function failure(status: number): DailyHadithResult {
  return { success: false, error: `HadeethEnc returned HTTP ${status}.` };
}

async function readCachedHadith(dateKey: string): Promise<DailyHadith | null> {
  try {
    const raw = await AsyncStorage.getItem(`${CACHE_KEY_PREFIX}${dateKey}`);
    if (raw === null) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    return isDailyHadith(parsed, dateKey) ? parsed : null;
  } catch {
    return null;
  }
}
