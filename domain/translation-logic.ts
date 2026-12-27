import { getSurahByNumber } from '../data/quran-metadata';
import type { AyatContent, SurahContent, TranslationKey } from '../types/translation';
import { getTranslationInfo } from '../types/translation';

export function stripHtmlMarkup(text: string): string {
  return text
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function normalizeAyat(
  translationKey: TranslationKey,
  raw: Record<string, unknown>,
): AyatContent | null {
  const sura = toInteger(raw.sura);
  const aya = toInteger(raw.aya);
  if (sura === null || aya === null) {
    return null;
  }
  if (typeof raw.arabic_text !== 'string' || typeof raw.translation !== 'string') {
    return null;
  }
  let translation = raw.translation;
  let footnotes = typeof raw.footnotes === 'string' ? raw.footnotes : null;
  if (
    translationKey === 'bengali_zakaria' &&
    sura === 18 &&
    aya === 32 &&
    footnotes !== null &&
    stripHtmlMarkup(translation).includes('রুকু')
  ) {
    translation = footnotes;
    footnotes = null;
  }
  return {
    sura,
    aya,
    arabicText: raw.arabic_text.trim(),
    translation: stripHtmlMarkup(translation),
    footnotes: footnotes === null ? null : stripHtmlMarkup(footnotes) || null,
  };
}

export function parseSurahResponse(
  translationKey: TranslationKey,
  surah: number,
  payload: unknown,
  fetchedAt: string = new Date().toISOString(),
): SurahContent | null {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    return null;
  }
  const result = (payload as Record<string, unknown>).result;
  if (!Array.isArray(result)) {
    return null;
  }
  const expectedCount = getSurahByNumber(surah).totalAyat;
  if (result.length !== expectedCount) {
    return null;
  }
  const ayat: AyatContent[] = [];
  for (let index = 0; index < result.length; index += 1) {
    const raw = result[index];
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      return null;
    }
    const normalized = normalizeAyat(translationKey, raw as Record<string, unknown>);
    if (normalized === null || normalized.sura !== surah || normalized.aya !== index + 1) {
      return null;
    }
    ayat.push(normalized);
  }
  return {
    translationKey,
    version: getTranslationInfo(translationKey).version,
    surah,
    fetchedAt,
    ayat,
  };
}

export function isValidSurahContent(
  value: unknown,
  translationKey: TranslationKey,
  surah: number,
): value is SurahContent {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  if (
    candidate.translationKey !== translationKey ||
    candidate.surah !== surah ||
    candidate.version !== getTranslationInfo(translationKey).version ||
    typeof candidate.fetchedAt !== 'string' ||
    !Array.isArray(candidate.ayat)
  ) {
    return false;
  }
  const expectedCount = getSurahByNumber(surah).totalAyat;
  if (candidate.ayat.length !== expectedCount) {
    return false;
  }
  return candidate.ayat.every((item, index) => {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      return false;
    }
    const ayat = item as Record<string, unknown>;
    return (
      ayat.sura === surah &&
      ayat.aya === index + 1 &&
      typeof ayat.arabicText === 'string' &&
      ayat.arabicText.length > 0 &&
      typeof ayat.translation === 'string' &&
      ayat.translation.length > 0 &&
      (ayat.footnotes === null || typeof ayat.footnotes === 'string')
    );
  });
}

function toInteger(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value)) {
    return value;
  }
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    return Number(value);
  }
  return null;
}
