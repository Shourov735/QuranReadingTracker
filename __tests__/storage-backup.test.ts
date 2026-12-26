import { describe, expect, it } from 'vitest';
import {
  isArabicProgress,
  isBanglaProgress,
  summarizeBackup,
  validateBackupData,
} from '../domain/data-validation';
import { getAllSurahs } from '../data/quran-metadata';
import type { BackupData } from '../types/backup';
import { createHistoryEntry } from '../types/history';
import { createDefaultArabicProgress, createDefaultBanglaProgress } from '../types/progress';
import { createDefaultReminderSettings } from '../types/settings';

function createValidBackup(): BackupData {
  return {
    version: 1,
    exportedAt: '2026-09-24T12:00:00.000Z',
    arabicProgress: { surah: 2, ruku: 12, completed: false, completedCount: 1, lastUpdatedAt: null },
    banglaProgress: { surah: 4, ayat: 35, completed: false, completedCount: 0, lastUpdatedAt: null },
    readingDays: {
      '2026-09-24': { date: '2026-09-24', arabicUpdated: true, banglaUpdated: true },
    },
    history: [createHistoryEntry('arabic', 1, 1, 2, 1, '2026-09-24')],
    reminderSettings: createDefaultReminderSettings(),
    themePreference: 'system',
  };
}

describe('validateBackupData', () => {
  it('accepts a well-formed backup and summarizes it', () => {
    const backup = createValidBackup();
    expect(validateBackupData(backup)).toEqual({ valid: true });
    expect(summarizeBackup(backup)).toMatchObject({
      arabicSurah: 2,
      arabicRuku: 12,
      banglaSurah: 4,
      banglaAyat: 35,
      historyCount: 1,
      readingDaysCount: 1,
    });
  });

  it('rejects empty progress objects instead of wiping progress', () => {
    const backup = { ...createValidBackup(), arabicProgress: {} };
    const result = validateBackupData(backup);
    expect(result.valid).toBe(false);
  });

  it('rejects out-of-range surah and position values', () => {
    const badSurah = createValidBackup();
    badSurah.arabicProgress = { ...badSurah.arabicProgress, surah: 200 };
    expect(validateBackupData(badSurah).valid).toBe(false);

    const badRuku = createValidBackup();
    badRuku.arabicProgress = { ...badRuku.arabicProgress, surah: 2, ruku: 999 };
    const result = validateBackupData(badRuku);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.error).toContain('ruku 999');
    }

    const badAyat = createValidBackup();
    badAyat.banglaProgress = { ...badAyat.banglaProgress, surah: 1, ayat: 8 };
    expect(validateBackupData(badAyat).valid).toBe(false);
  });

  it('rejects unsupported versions and missing fields', () => {
    expect(validateBackupData({ ...createValidBackup(), version: 2 }).valid).toBe(false);
    const missingReminder: Record<string, unknown> = { ...createValidBackup() };
    delete missingReminder.reminderSettings;
    expect(validateBackupData(missingReminder).valid).toBe(false);
    const missingTheme: Record<string, unknown> = { ...createValidBackup() };
    delete missingTheme.themePreference;
    expect(validateBackupData(missingTheme).valid).toBe(false);
  });

  it('rejects invalid reminder, theme, reading days, and history', () => {
    const badReminder = createValidBackup();
    badReminder.reminderSettings = { enabled: true, hour: 24, minute: 0 };
    expect(validateBackupData(badReminder).valid).toBe(false);

    const badTheme = { ...createValidBackup(), themePreference: 'blue' };
    expect(validateBackupData(badTheme).valid).toBe(false);

    const badDays = createValidBackup();
    badDays.readingDays = {
      '2026-09-24': { date: '2026-09-25', arabicUpdated: true, banglaUpdated: true },
    };
    expect(validateBackupData(badDays).valid).toBe(false);

    const badHistory = createValidBackup();
    badHistory.history = [createHistoryEntry('bangla', 1, 1, 1, 99, '2026-09-24')];
    expect(validateBackupData(badHistory).valid).toBe(false);

    const duplicateIds = createValidBackup();
    const entry = createHistoryEntry('arabic', 1, 1, 2, 1, '2026-09-24');
    duplicateIds.history = [entry, entry];
    expect(validateBackupData(duplicateIds).valid).toBe(false);
  });

  it('rejects completed flags that are not at the end of Surah 114', () => {
    const backup = createValidBackup();
    backup.banglaProgress = {
      surah: 50,
      ayat: 10,
      completed: true,
      completedCount: 1,
      lastUpdatedAt: null,
    };
    expect(validateBackupData(backup).valid).toBe(false);
    expect(
      isBanglaProgress({
        surah: 114,
        ayat: 6,
        completed: true,
        completedCount: 1,
        lastUpdatedAt: null,
      }),
    ).toBe(true);
    expect(isArabicProgress(createDefaultArabicProgress())).toBe(true);
    expect(isBanglaProgress(createDefaultBanglaProgress())).toBe(true);
  });
});

describe('quran metadata integrity', () => {
  it('contains 114 sequential surahs with expected totals', () => {
    const surahs = getAllSurahs();
    expect(surahs).toHaveLength(114);
    surahs.forEach((surah, index) => {
      expect(surah.number).toBe(index + 1);
      expect(surah.totalAyat).toBeGreaterThanOrEqual(1);
      expect(surah.totalRuku).toBeGreaterThanOrEqual(1);
    });
    expect(surahs.reduce((sum, surah) => sum + surah.totalAyat, 0)).toBe(6236);
    expect(surahs.reduce((sum, surah) => sum + surah.totalRuku, 0)).toBe(556);
  });
});
