import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {
  formatDateKey,
  resetArabicProgress,
  resetBanglaProgress,
} from '../domain/progress-logic';
import {
  getArabicProgress,
  getBanglaProgress,
  setArabicProgress as persistArabicProgress,
  setBanglaProgress as persistBanglaProgress,
} from '../services/progress-storage';
import {
  checkNotificationPermissions,
  formatReminderTime,
  getReminderSettings,
  requestNotificationPermissions,
  sendTestNotification,
  setReminderSettings as persistReminderSettings,
} from '../services/notification-service';
import {
  copyBackupToClipboard,
  exportBackupToFile,
  parseBackupJson,
  pickBackupFile,
  readBackupFromClipboard,
  restoreFromJson,
} from '../services/backup-service';
import { appendHistoryEntry, clearAllHistory } from '../services/history-storage';
import { createHistoryEntry } from '../types/history';
import {
  getTranslationPreference,
  setTranslationPreference,
} from '../services/quranenc-service';
import type { TranslationKey } from '../types/translation';
import { TRANSLATIONS } from '../types/translation';
import { fonts } from '../theme/fonts';
import { SectionHeader } from '../components/ui';
import type { ThemeColors, ThemePreference } from '../theme/colors';
import { useTheme } from '../theme/theme-context';
import type { ArabicProgress, BanglaProgress } from '../types/progress';
import type { ReminderSettings } from '../types/settings';

const GITHUB_URL = 'https://github.com/Shourov735/QuranReadingTracker';

const themeOptions: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export default function SettingsScreen() {
  const { colors, preference, setPreference } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [arabicProgress, setArabicProgress] = useState<ArabicProgress | null>(null);
  const [banglaProgress, setBanglaProgress] = useState<BanglaProgress | null>(null);
  const [reminderSettings, setReminderSettingsState] = useState<ReminderSettings | null>(null);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [testNotificationBusy, setTestNotificationBusy] = useState(false);
  const [translationKey, setTranslationKey] = useState<TranslationKey>('bengali_zakaria');

  const loadData = useCallback(async () => {
    const [arabic, bangla, settings, granted, storedTranslation] = await Promise.all([
      getArabicProgress(),
      getBanglaProgress(),
      getReminderSettings(),
      checkNotificationPermissions(),
      getTranslationPreference(),
    ]);
    setArabicProgress(arabic);
    setBanglaProgress(bangla);
    setReminderSettingsState(settings);
    setPermissionGranted(granted);
    setTranslationKey(storedTranslation);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const [arabic, bangla, settings, granted, storedTranslation] = await Promise.all([
        getArabicProgress(),
        getBanglaProgress(),
        getReminderSettings(),
        checkNotificationPermissions(),
        getTranslationPreference(),
      ]);
      if (active) {
        setArabicProgress(arabic);
        setBanglaProgress(bangla);
        setReminderSettingsState(settings);
        setPermissionGranted(granted);
        setTranslationKey(storedTranslation);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', async (state) => {
      if (state === 'active') {
        const granted = await checkNotificationPermissions();
        setPermissionGranted(granted);
      }
    });
    return () => subscription.remove();
  }, []);

  const handleToggleReminder = useCallback(
    async (enabled: boolean) => {
      if (reminderSettings === null) {
        return;
      }
      if (enabled) {
        const granted = await requestNotificationPermissions();
        setPermissionGranted(granted);
        if (!granted) {
          Alert.alert(
            'Permission Required',
            'Notifications are disabled for this app. Please enable notifications in your device settings to receive daily reminders.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => void Linking.openSettings() },
            ],
          );
          return;
        }
      }
      const nextSettings: ReminderSettings = {
        ...reminderSettings,
        enabled,
      };
      setReminderSettingsState(nextSettings);
      try {
        await persistReminderSettings(nextSettings);
      } catch {
        Alert.alert('Update failed', 'Could not update reminder setting.');
      }
    },
    [reminderSettings],
  );

  const handleGrantPermission = useCallback(async () => {
    const granted = await requestNotificationPermissions();
    setPermissionGranted(granted);
    if (!granted) {
      Alert.alert(
        'Permission Required',
        'Notification permission is still disabled. Open device settings to allow notifications.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => void Linking.openSettings() },
        ],
      );
    } else if (reminderSettings && reminderSettings.enabled) {
      await persistReminderSettings(reminderSettings);
    }
  }, [reminderSettings]);

  const handleSendTestNotification = useCallback(async () => {
    setTestNotificationBusy(true);
    const success = await sendTestNotification();
    setTestNotificationBusy(false);
    if (success) {
      setPermissionGranted(true);
      Alert.alert(
        'Test Notification Sent',
        'A notification has been triggered. Please check your notification drawer or lock screen.',
      );
    } else {
      setPermissionGranted(false);
      Alert.alert(
        'Permission Needed',
        'Could not send notification. Please allow notifications for Quran Reading Tracker in your device settings.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => void Linking.openSettings() },
        ],
      );
    }
  }, []);

  const handleTimeChange = useCallback(
    async (event: DateTimePickerEvent, selectedDate?: Date) => {
      setShowTimePicker(Platform.OS === 'ios');
      if (event.type === 'set' && selectedDate && reminderSettings) {
        const nextSettings: ReminderSettings = {
          ...reminderSettings,
          hour: selectedDate.getHours(),
          minute: selectedDate.getMinutes(),
        };
        setReminderSettingsState(nextSettings);
        try {
          await persistReminderSettings(nextSettings);
        } catch {
          Alert.alert('Update failed', 'Could not update reminder time.');
        }
      }
    },
    [reminderSettings],
  );

  const performReset = useCallback(
    async (track: 'arabic' | 'bangla') => {
      try {
        const todayKey = formatDateKey(new Date());
        if (track === 'arabic') {
          if (arabicProgress === null) {
            return;
          }
          const next = resetArabicProgress(arabicProgress);
          await persistArabicProgress(next);
          setArabicProgress(next);
          if (arabicProgress.surah !== 1 || arabicProgress.ruku !== 1 || arabicProgress.completed) {
            await appendHistoryEntry(
              createHistoryEntry(
                'arabic',
                arabicProgress.surah,
                arabicProgress.ruku,
                next.surah,
                next.ruku,
                todayKey,
                new Date().toISOString(),
                { fromCompleted: arabicProgress.completed, toCompleted: false },
              ),
            ).catch(() => undefined);
          }
        } else {
          if (banglaProgress === null) {
            return;
          }
          const next = resetBanglaProgress(banglaProgress);
          await persistBanglaProgress(next);
          setBanglaProgress(next);
          if (banglaProgress.surah !== 1 || banglaProgress.ayat !== 1 || banglaProgress.completed) {
            await appendHistoryEntry(
              createHistoryEntry(
                'bangla',
                banglaProgress.surah,
                banglaProgress.ayat,
                next.surah,
                next.ayat,
                todayKey,
                new Date().toISOString(),
                { fromCompleted: banglaProgress.completed, toCompleted: false },
              ),
            ).catch(() => undefined);
          }
        }
      } catch {
        Alert.alert('Reset failed', 'Your progress could not be reset. Please try again.');
      }
    },
    [arabicProgress, banglaProgress],
  );

  const confirmReset = useCallback(
    (track: 'arabic' | 'bangla') => {
      const trackLabel = track === 'arabic' ? 'Arabic' : 'Bangla';
      const positionLabel = track === 'arabic' ? 'Ruku 1' : 'Ayat 1';
      const otherTrack = track === 'arabic' ? 'Bangla' : 'Arabic';
      Alert.alert(
        `Reset ${trackLabel} progress?`,
        `Your reading position will restart at Surah 1, ${positionLabel}. The lifetime completed count is kept, and ${otherTrack} progress is not affected.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Reset', style: 'destructive', onPress: () => void performReset(track) },
        ],
      );
    },
    [performReset],
  );

  const handleExportFile = useCallback(async () => {
    setBackupBusy(true);
    const result = await exportBackupToFile();
    setBackupBusy(false);
    if (!result.success) {
      Alert.alert('Export failed', result.error || 'Failed to export backup file.');
    }
  }, []);

  const handleExportClipboard = useCallback(async () => {
    setBackupBusy(true);
    const result = await copyBackupToClipboard();
    setBackupBusy(false);
    if (result.success) {
      Alert.alert('Copied', 'Backup data copied to clipboard.');
    } else {
      Alert.alert('Copy failed', result.error || 'Failed to copy backup.');
    }
  }, []);

  const confirmRestore = useCallback(
    (json: string, sourceLabel: string) => {
      const parsed = parseBackupJson(json);
      if (!parsed.success || !parsed.summary) {
        Alert.alert('Invalid backup', parsed.error || 'This backup could not be read.');
        return;
      }
      const summary = parsed.summary;
      const exportedDate = new Date(summary.exportedAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
      Alert.alert(
        'Replace current data with this backup?',
        `Exported ${exportedDate} from ${sourceLabel}.\n` +
          `Arabic: Surah ${summary.arabicSurah}, Ruku ${summary.arabicRuku}\n` +
          `Bangla: Surah ${summary.banglaSurah}, Ayat ${summary.banglaAyat}\n` +
          `History entries: ${summary.historyCount}\n` +
          `Reading days: ${summary.readingDaysCount}\n\n` +
          'Your current progress, history, streaks and settings will be replaced. ' +
          'A snapshot of your current data is kept on this device before restoring.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Restore',
            style: 'destructive',
            onPress: async () => {
              setBackupBusy(true);
              const result = await restoreFromJson(json);
              setBackupBusy(false);
              if (result.success && result.data) {
                await loadData();
                await setPreference(result.data.themePreference);
                if (result.data.translationPreference) {
                  await setTranslationPreference(result.data.translationPreference);
                  setTranslationKey(result.data.translationPreference);
                }
                Alert.alert('Restored', 'Backup restored successfully.');
              } else {
                Alert.alert('Restore failed', result.error || 'Failed to restore backup.');
              }
            },
    },
        ],
      );
    },
    [loadData, setPreference],
  );

  const handleImportFile = useCallback(async () => {
    setBackupBusy(true);
    const result = await pickBackupFile();
    setBackupBusy(false);
    if (result.success && result.json) {
      confirmRestore(result.json, 'file');
    } else if (result.error !== 'File selection was canceled.') {
      Alert.alert('Import failed', result.error || 'Failed to read backup file.');
    }
  }, [confirmRestore]);

  const handleImportClipboard = useCallback(async () => {
    setBackupBusy(true);
    const result = await readBackupFromClipboard();
    setBackupBusy(false);
    if (result.success && result.json) {
      confirmRestore(result.json, 'clipboard');
    } else {
      Alert.alert('Restore failed', result.error || 'Failed to read backup from clipboard.');
    }
  }, [confirmRestore]);

  const handleClearHistory = useCallback(() => {
    Alert.alert(
      'Clear all reading history?',
      'This will delete all past activity logs. Your current reading positions and streak will not be lost.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear History',
          style: 'destructive',
          onPress: async () => {
            try {
              await clearAllHistory();
              Alert.alert('History Cleared', 'All reading history records have been cleared.');
            } catch {
              Alert.alert('Error', 'Failed to clear reading history.');
            }
    },
        },
      ],
    );
  }, []);

  const openGitHub = useCallback(async () => {
    try {
      await Linking.openURL(GITHUB_URL);
    } catch {
      Alert.alert('Could not open link', 'The GitHub repository could not be opened.');
    }
  }, []);

  if (arabicProgress === null || banglaProgress === null || reminderSettings === null) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const pickerDate = new Date();
  pickerDate.setHours(reminderSettings.hour, reminderSettings.minute, 0, 0);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.section}>
        <SectionHeader icon="notifications-outline" title="Daily Reminder" />
        <View style={styles.card}>
          <View style={styles.switchRow}>
            <View style={styles.switchInfo}>
              <Text style={styles.cardTitle}>Daily Notifications</Text>
              <Text style={styles.cardBody}>Remind me to read Quran every day</Text>
            </View>
            <Switch
              value={reminderSettings.enabled}
              onValueChange={handleToggleReminder}
              trackColor={{ false: colors.border, true: colors.accent }}
              thumbColor={colors.surface}
            />
          </View>

          {reminderSettings.enabled && (
            <>
              <View style={styles.timeSelectSection}>
                <Text style={styles.cardBody}>Reminder Time:</Text>
                <Pressable
                  style={styles.timePickerButton}
                  onPress={() => setShowTimePicker(true)}
                >
                  <Text style={styles.reminderTime}>
                    {formatReminderTime(reminderSettings.hour, reminderSettings.minute)}
                  </Text>
                  <Text style={styles.changeTimeHint}>Tap to change</Text>
                </Pressable>
              </View>

              <View style={styles.permissionStatusRow}>
                <Text style={permissionGranted ? styles.permissionGrantedText : styles.permissionWarningText}>
                  {permissionGranted ? '✓ Notification permission allowed' : '⚠️ Notification permission needed'}
                </Text>
                {!permissionGranted && (
                  <Pressable style={styles.grantPermissionButton} onPress={() => void handleGrantPermission()}>
                    <Text style={styles.grantPermissionButtonText}>Enable</Text>
                  </Pressable>
                )}
              </View>

              <Pressable
                style={[styles.testNotificationButton, testNotificationBusy && styles.buttonDisabled]}
                onPress={() => void handleSendTestNotification()}
                disabled={testNotificationBusy}
              >
                {testNotificationBusy ? (
                  <ActivityIndicator size="small" color={colors.accentText} />
                ) : (
                  <Text style={styles.testNotificationButtonText}>Send Test Notification</Text>
                )}
              </Pressable>
            </>
          )}

          {showTimePicker && (
            <DateTimePicker
              value={pickerDate}
              mode="time"
              is24Hour={false}
              display="default"
              onChange={handleTimeChange}
            />
          )}
        </View>
      </View>

      <View style={styles.section}>
        <SectionHeader icon="color-palette-outline" title="Appearance" />
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Theme</Text>
          <Text style={styles.cardBody}>
            System follows your device setting. Choosing Light or Dark overrides it.
          </Text>
          <View style={styles.themeOptionsRow}>
            {themeOptions.map((option) => {
              const selected = preference === option.value;
              return (
                <Pressable
                  key={option.value}
                  style={[styles.themeOption, selected && styles.themeOptionSelected]}
                  onPress={() => void setPreference(option.value)}
                >
                  <Text
                    style={[styles.themeOptionLabel, selected && styles.themeOptionLabelSelected]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <SectionHeader icon="language-outline" title="Bangla Translation" />
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Translation for Read Ayat</Text>
          <Text style={styles.cardBody}>
            Used when reading ayat in the app. Content is downloaded from QuranEnc.com
            once per surah and saved on this device for offline reading.
          </Text>
          <View style={styles.themeOptionsRow}>
            {TRANSLATIONS.map((translation) => {
              const selected = translationKey === translation.key;
              return (
                <Pressable
                  key={translation.key}
                  style={[styles.themeOption, selected && styles.themeOptionSelected]}
                  onPress={() => {
                    setTranslationKey(translation.key);
                    void setTranslationPreference(translation.key);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Translation: ${translation.label}`}
                >
                  <Text
                    style={[styles.themeOptionLabel, selected && styles.themeOptionLabelSelected]}
                  >
                    {translation.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <SectionHeader icon="cloud-upload-outline" title="Backup & Restore" />
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Data Portability</Text>
          <Text style={styles.cardBody}>
            Export your reading progress, streaks, and history to a backup file or clipboard.
          </Text>

          <View style={styles.backupActionsGrid}>
            <Pressable
              style={[styles.backupButton, backupBusy && styles.buttonDisabled]}
              onPress={() => void handleExportFile()}
              disabled={backupBusy}
            >
              <Text style={styles.backupButtonText}>Export File</Text>
            </Pressable>
            <Pressable
              style={[styles.backupButton, backupBusy && styles.buttonDisabled]}
              onPress={() => void handleExportClipboard()}
              disabled={backupBusy}
            >
              <Text style={styles.backupButtonText}>Copy to Clipboard</Text>
            </Pressable>
          </View>

          <View style={styles.backupActionsGrid}>
            <Pressable
              style={[styles.backupButtonSecondary, backupBusy && styles.buttonDisabled]}
              onPress={() => void handleImportFile()}
              disabled={backupBusy}
            >
              <Text style={styles.backupButtonTextSecondary}>Import File</Text>
            </Pressable>
            <Pressable
              style={[styles.backupButtonSecondary, backupBusy && styles.buttonDisabled]}
              onPress={() => void handleImportClipboard()}
              disabled={backupBusy}
            >
              <Text style={styles.backupButtonTextSecondary}>Paste from Clipboard</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <SectionHeader icon="time-outline" title="Reading History" />
        <View style={styles.card}>
          <Text style={styles.cardTitle}>History Records</Text>
          <Text style={styles.cardBody}>
            Clean up all logged reading entries if you wish to start a clean log.
          </Text>
          <Pressable style={styles.clearHistoryButton} onPress={handleClearHistory}>
            <Text style={styles.clearHistoryButtonLabel}>Clear Reading History</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.section}>
        <SectionHeader icon="refresh-outline" title="Reset Progress" />
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Arabic Reading</Text>
          <Text style={styles.cardBody}>
            Restarts at Surah 1, Ruku 1. The lifetime completed count is kept.
          </Text>
          <Pressable style={styles.resetButton} onPress={() => confirmReset('arabic')}>
            <Text style={styles.resetButtonLabel}>Reset Arabic Progress</Text>
          </Pressable>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Bangla Reading</Text>
          <Text style={styles.cardBody}>
            Restarts at Surah 1, Ayat 1. The lifetime completed count is kept.
          </Text>
          <Pressable style={styles.resetButton} onPress={() => confirmReset('bangla')}>
            <Text style={styles.resetButtonLabel}>Reset Bangla Progress</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.section}>
        <SectionHeader icon="information-circle-outline" title="About" />
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Quran Reading Tracker</Text>
          <Text style={styles.cardBody}>
            Track your daily Quran reading in Arabic and Bangla — offline, on your device.
          </Text>
          <Pressable style={styles.linkButton} onPress={() => void openGitHub()}>
            <Text style={styles.linkButtonLabel}>GitHub Repository</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      padding: 16,
      gap: 24,
    },
    loadingContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    section: {
      gap: 8,
    },
    sectionTitle: {
      fontFamily: fonts.uiBold,
      fontSize: 13,
      color: colors.textSecondary,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    card: {
      backgroundColor: colors.surface,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.08,
      shadowRadius: 10,
      elevation: 2,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      gap: 12,
    },
    cardTitle: {
      fontFamily: fonts.uiBold,
      fontSize: 16,
      color: colors.textPrimary,
    },
    cardBody: {
      fontFamily: fonts.ui,
      fontSize: 14,
      color: colors.textSecondary,
      lineHeight: 20,
    },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    switchInfo: {
      flex: 1,
      gap: 2,
    },
    timeSelectSection: {
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      gap: 8,
    },
    timePickerButton: {
      backgroundColor: colors.background,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      alignItems: 'center',
    },
    reminderTime: {
      fontFamily: fonts.uiBold,
      fontSize: 32,
      color: colors.accent,
    },
    changeTimeHint: {
      fontFamily: fonts.ui,
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    permissionStatusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 6,
    },
    permissionGrantedText: {
      fontFamily: fonts.uiSemiBold,
      fontSize: 13,
      color: '#10B981',
    },
    permissionWarningText: {
      fontFamily: fonts.uiSemiBold,
      fontSize: 13,
      color: '#F59E0B',
    },
    grantPermissionButton: {
      backgroundColor: colors.accent,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 6,
    },
    grantPermissionButtonText: {
      color: colors.accentText,
      fontFamily: fonts.uiBold,
      fontSize: 13,
    },
    testNotificationButton: {
      backgroundColor: colors.accent,
      borderRadius: 14,
      paddingVertical: 12,
      alignItems: 'center',
      marginTop: 4,
    },
    testNotificationButtonText: {
      color: colors.accentText,
      fontFamily: fonts.uiBold,
      fontSize: 14,
    },
    themeOptionsRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 4,
    },
    themeOption: {
      flex: 1,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      paddingVertical: 10,
      alignItems: 'center',
    },
    themeOptionSelected: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    themeOptionLabel: {
      fontFamily: fonts.uiSemiBold,
      fontSize: 15,
      color: colors.textPrimary,
    },
    themeOptionLabelSelected: {
      color: colors.accentText,
    },
    backupActionsGrid: {
      flexDirection: 'row',
      gap: 10,
    },
    backupButton: {
      flex: 1,
      backgroundColor: colors.accent,
      borderRadius: 14,
      paddingVertical: 12,
      alignItems: 'center',
    },
    backupButtonText: {
      color: colors.accentText,
      fontFamily: fonts.uiBold,
      fontSize: 14,
    },
    backupButtonSecondary: {
      flex: 1,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      paddingVertical: 12,
      alignItems: 'center',
    },
    backupButtonTextSecondary: {
      color: colors.textPrimary,
      fontFamily: fonts.uiBold,
      fontSize: 14,
    },
    buttonDisabled: {
      opacity: 0.5,
    },
    clearHistoryButton: {
      marginTop: 4,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
      borderRadius: 14,
      paddingVertical: 12,
      alignItems: 'center',
    },
    clearHistoryButtonLabel: {
      color: colors.textPrimary,
      fontFamily: fonts.uiSemiBold,
      fontSize: 14,
    },
    resetButton: {
      marginTop: 4,
      borderWidth: 1,
      borderColor: colors.destructive,
      borderRadius: 14,
      paddingVertical: 12,
      alignItems: 'center',
    },
    resetButtonLabel: {
      color: colors.destructiveText,
      fontFamily: fonts.uiSemiBold,
      fontSize: 15,
    },
    linkButton: {
      marginTop: 4,
      backgroundColor: colors.accent,
      borderRadius: 14,
      paddingVertical: 12,
      alignItems: 'center',
    },
    linkButtonLabel: {
      color: colors.accentText,
      fontFamily: fonts.uiSemiBold,
      fontSize: 15,
    },
  });
}
