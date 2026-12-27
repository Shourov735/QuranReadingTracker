import { getAllSurahs, getSurahByNumber } from '../data/quran-metadata';
import type { BackupData, BackupSummary } from '../types/backup';
import type { HistoryEntry } from '../types/history';
import type {
  ArabicProgress,
  BanglaProgress,
  ReadingDay,
  ReadingDays,
} from '../types/progress';
import type { ReminderSettings } from '../types/settings';
import type { ThemePreference } from '../theme/colors';
import { isTranslationKey } from '../types/translation';

export type ValidationResult =
  | { valid: true }
  | { valid: false; error: string };

export function isArabicProgress(value: unknown): value is ArabicProgress {
  if (!isRecord(value) || !isSurahNumber(value.surah)) {
    return false;
  }
  const totalRuku = getSurahByNumber(value.surah).totalRuku;
  return (
    isIntegerInRange(value.ruku, 1, totalRuku) &&
    typeof value.completed === 'boolean' &&
    (!value.completed || (value.surah === 114 && value.ruku === totalRuku)) &&
    isNonNegativeInteger(value.completedCount) &&
    isNullableDateString(value.lastUpdatedAt)
  );
}

export function isBanglaProgress(value: unknown): value is BanglaProgress {
  if (!isRecord(value) || !isSurahNumber(value.surah)) {
    return false;
  }
  const totalAyat = getSurahByNumber(value.surah).totalAyat;
  return (
    isIntegerInRange(value.ayat, 1, totalAyat) &&
    typeof value.completed === 'boolean' &&
    (!value.completed || (value.surah === 114 && value.ayat === totalAyat)) &&
    isNonNegativeInteger(value.completedCount) &&
    isNullableDateString(value.lastUpdatedAt)
  );
}

export function isReadingDays(value: unknown): value is ReadingDays {
  if (!isRecord(value)) {
    return false;
  }
  return Object.entries(value).every(
    ([dateKey, day]) => isDateKey(dateKey) && isReadingDay(day) && day.date === dateKey,
  );
}

export function isReadingDay(value: unknown): value is ReadingDay {
  return (
    isRecord(value) &&
    typeof value.date === 'string' &&
    isDateKey(value.date) &&
    typeof value.arabicUpdated === 'boolean' &&
    typeof value.banglaUpdated === 'boolean'
  );
}

export function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (!isRecord(value)) {
    return false;
  }
  if (value.track !== 'arabic' && value.track !== 'bangla') {
    return false;
  }
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.date === 'string' &&
    isDateKey(value.date) &&
    (value.createdAt === undefined ||
      (typeof value.createdAt === 'string' && isDateString(value.createdAt))) &&
    isPositionInRange(value.track, value.fromSurah, value.fromPosition) &&
    isPositionInRange(value.track, value.toSurah, value.toPosition) &&
    (value.fromCompleted === undefined || typeof value.fromCompleted === 'boolean') &&
    (value.toCompleted === undefined || typeof value.toCompleted === 'boolean')
  );
}

export function isReminderSettings(value: unknown): value is ReminderSettings {
  return (
    isRecord(value) &&
    typeof value.enabled === 'boolean' &&
    isIntegerInRange(value.hour, 0, 23) &&
    isIntegerInRange(value.minute, 0, 59)
  );
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system';
}

export function validateBackupData(value: unknown): ValidationResult {
  if (!isRecord(value)) {
    return invalid('Backup is not a JSON object.');
  }
  if (value.version !== 1) {
    return invalid(`Unsupported backup version: ${String(value.version)}. Expected version 1.`);
  }
  if (typeof value.exportedAt !== 'string' || !isDateString(value.exportedAt)) {
    return invalid('Backup exportedAt is missing or not a valid date.');
  }
  if (!isArabicProgress(value.arabicProgress)) {
    return invalid(
      `Arabic progress is invalid: ${describePositionProblem('arabic', value.arabicProgress)}`,
    );
  }
  if (!isBanglaProgress(value.banglaProgress)) {
    return invalid(
      `Bangla progress is invalid: ${describePositionProblem('bangla', value.banglaProgress)}`,
    );
  }
  if (!isReadingDays(value.readingDays)) {
    return invalid('Reading days are invalid.');
  }
  if (!Array.isArray(value.history) || !value.history.every(isHistoryEntry)) {
    return invalid('History entries are invalid.');
  }
  const historyIds = value.history.map((entry) => entry.id);
  if (new Set(historyIds).size !== historyIds.length) {
    return invalid('History entries contain duplicate ids.');
  }
  if (!isReminderSettings(value.reminderSettings)) {
    return invalid('Reminder settings are invalid.');
  }
  if (!isThemePreference(value.themePreference)) {
    return invalid('Theme preference is invalid.');
  }
  if (
    value.translationPreference !== undefined &&
    !isTranslationKey(value.translationPreference)
  ) {
    return invalid('Translation preference is invalid.');
  }
  return { valid: true };
}

export function isValidBackupData(value: unknown): value is BackupData {
  return validateBackupData(value).valid;
}

export function summarizeBackup(data: BackupData): BackupSummary {
  return {
    exportedAt: data.exportedAt,
    arabicSurah: data.arabicProgress.surah,
    arabicRuku: data.arabicProgress.ruku,
    banglaSurah: data.banglaProgress.surah,
    banglaAyat: data.banglaProgress.ayat,
    historyCount: data.history.length,
    readingDaysCount: Object.keys(data.readingDays).length,
  };
}

function describePositionProblem(track: 'arabic' | 'bangla', value: unknown): string {
  if (!isRecord(value)) {
    return 'missing or not an object.';
  }
  if (!isSurahNumber(value.surah)) {
    return `surah ${String(value.surah)} is outside 1-${getAllSurahs().length}.`;
  }
  const surah = getSurahByNumber(value.surah);
  const position = track === 'arabic' ? value.ruku : value.ayat;
  const total = track === 'arabic' ? surah.totalRuku : surah.totalAyat;
  const label = track === 'arabic' ? 'ruku' : 'ayat';
  if (!isIntegerInRange(position, 1, total)) {
    return `${label} ${String(position)} is outside 1-${total} for Surah ${value.surah}.`;
  }
  return 'one or more fields have the wrong type or value.';
}

function isPositionInRange(
  track: 'arabic' | 'bangla',
  surah: unknown,
  position: unknown,
): boolean {
  if (!isSurahNumber(surah)) {
    return false;
  }
  const meta = getSurahByNumber(surah);
  const total = track === 'arabic' ? meta.totalRuku : meta.totalAyat;
  return isIntegerInRange(position, 1, total);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSurahNumber(value: unknown): value is number {
  return isIntegerInRange(value, 1, getAllSurahs().length);
}

function isIntegerInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function isNonNegativeInteger(value: unknown): boolean {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isNullableDateString(value: unknown): boolean {
  return value === null || (typeof value === 'string' && isDateString(value));
}

function isDateString(value: string): boolean {
  return !Number.isNaN(Date.parse(value));
}

function isDateKey(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match === null) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
  );
}

function invalid(error: string): ValidationResult {
  return { valid: false, error };
}
