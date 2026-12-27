import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { File } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Clipboard from 'expo-clipboard';
import { summarizeBackup, validateBackupData } from '../domain/data-validation';
import {
  getArabicProgress,
  getBanglaProgress,
  getReadingDays,
  setArabicProgress,
  setBanglaProgress,
  setReadingDays,
} from './progress-storage';
import { getHistoryEntries, setHistoryEntries } from './history-storage';
import { getReminderSettings, setReminderSettings } from './notification-service';
import { getThemePreference, setThemePreference } from './theme-storage';
import {
  getTranslationPreference,
  setTranslationPreference,
} from './quranenc-service';
import type { BackupData, BackupSummary } from '../types/backup';

export type { BackupData, BackupSummary };

const PRE_RESTORE_BACKUP_KEY = 'quran-reading-tracker:pre-restore-backup';

export interface ParsedBackup {
  success: boolean;
  data?: BackupData;
  summary?: BackupSummary;
  error?: string;
}

export async function createBackupJson(): Promise<string> {
  const [
    arabicProgress,
    banglaProgress,
    readingDays,
    history,
    reminderSettings,
    themePreference,
    translationPreference,
  ] = await Promise.all([
    getArabicProgress(),
    getBanglaProgress(),
    getReadingDays(),
    getHistoryEntries(),
    getReminderSettings(),
    getThemePreference(),
    getTranslationPreference(),
  ]);

  const payload: BackupData = {
    version: 1,
    exportedAt: new Date().toISOString(),
    arabicProgress,
    banglaProgress,
    readingDays,
    history: [...history].reverse(),
    reminderSettings,
    themePreference,
    translationPreference,
  };

  return JSON.stringify(payload, null, 2);
}

export function parseBackupJson(jsonString: string): ParsedBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    return { success: false, error: 'Failed to parse JSON backup.' };
  }
  const validation = validateBackupData(parsed);
  if (!validation.valid) {
    return { success: false, error: validation.error };
  }
  const data = parsed as BackupData;
  return { success: true, data, summary: summarizeBackup(data) };
}

export async function restoreFromJson(
  jsonString: string,
): Promise<{ success: boolean; error?: string; data?: BackupData }> {
  const parsed = parseBackupJson(jsonString);
  if (!parsed.success || !parsed.data) {
    return { success: false, error: parsed.error || 'Invalid backup file format.' };
  }
  const data = parsed.data;
  const snapshot = await createBackupJson();
  try {
    await AsyncStorage.setItem(PRE_RESTORE_BACKUP_KEY, snapshot);
    await writeBackupData(data);
    return { success: true, data };
  } catch {
    const rollback = parseBackupJson(snapshot);
    if (rollback.success && rollback.data) {
      try {
        await writeBackupData(rollback.data);
      } catch {
        return {
          success: false,
          error:
            'Restore failed and rollback also failed. Your pre-restore snapshot is kept on this device.',
        };
      }
    }
    return {
      success: false,
      error: 'Restore failed. Your previous data was restored from the pre-restore snapshot.',
    };
  }
}

async function writeBackupData(data: BackupData): Promise<void> {
  await setArabicProgress(data.arabicProgress);
  await setBanglaProgress(data.banglaProgress);
  await setReadingDays(data.readingDays);
  await setHistoryEntries(data.history);
  await setReminderSettings(data.reminderSettings);
  await setThemePreference(data.themePreference);
  if (data.translationPreference) {
    await setTranslationPreference(data.translationPreference);
  }
}

export async function exportBackupToFile(): Promise<{ success: boolean; error?: string }> {
  try {
    const isAvailable = await Sharing.isAvailableAsync();
    if (!isAvailable) {
      return { success: false, error: 'Sharing is not available on this device.' };
    }
    const json = await createBackupJson();
    const dateStr = new Date().toISOString().slice(0, 10);
    const directory = FileSystem.cacheDirectory || FileSystem.documentDirectory;
    const fileUri = `${directory}quran-reading-tracker-backup-${dateStr}.json`;

    await FileSystem.writeAsStringAsync(fileUri, json, {
      encoding: FileSystem.EncodingType.UTF8,
    });

    await Sharing.shareAsync(fileUri, {
      mimeType: 'application/json',
      dialogTitle: 'Export Quran Reading Tracker Backup',
      UTI: 'public.json',
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Export failed.' };
  }
}

export async function pickBackupFile(): Promise<{
  success: boolean;
  json?: string;
  error?: string;
}> {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: '*/*',
      copyToCacheDirectory: false,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return { success: false, error: 'File selection was canceled.' };
    }

    const fileUri = result.assets[0].uri;
    const content = await new File(fileUri).text();
    const trimmed = content.replace(/^\uFEFF/, '').trim();
    if (!trimmed) {
      return { success: false, error: 'Selected file is empty.' };
    }

    return { success: true, json: trimmed };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Import failed.' };
  }
}

export async function copyBackupToClipboard(): Promise<{ success: boolean; error?: string }> {
  try {
    const json = await createBackupJson();
    await Clipboard.setStringAsync(json);
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Clipboard copy failed.' };
  }
}

export async function readBackupFromClipboard(): Promise<{
  success: boolean;
  json?: string;
  error?: string;
}> {
  try {
    const content = await Clipboard.getStringAsync();
    if (!content || !content.trim()) {
      return { success: false, error: 'Clipboard is empty.' };
    }
    return { success: true, json: content.trim() };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Clipboard restore failed.',
    };
  }
}
