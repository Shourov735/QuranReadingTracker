import type { HistoryEntry } from './history';
import type { ArabicProgress, BanglaProgress, ReadingDays } from './progress';
import type { ReminderSettings } from './settings';
import type { ThemePreference } from '../theme/colors';

export interface BackupData {
  version: number;
  exportedAt: string;
  arabicProgress: ArabicProgress;
  banglaProgress: BanglaProgress;
  readingDays: ReadingDays;
  history: HistoryEntry[];
  reminderSettings: ReminderSettings;
  themePreference: ThemePreference;
}

export interface BackupSummary {
  exportedAt: string;
  arabicSurah: number;
  arabicRuku: number;
  banglaSurah: number;
  banglaAyat: number;
  historyCount: number;
  readingDaysCount: number;
}
