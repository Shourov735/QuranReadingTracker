import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { getSurahByNumber } from '../data/quran-metadata';
import {
  advanceAyats,
  formatDateKey,
  recordReadingDay,
} from '../domain/progress-logic';
import { appendHistoryEntry } from '../services/history-storage';
import {
  getBanglaProgress,
  getReadingDays,
  setBanglaProgress as persistBanglaProgress,
  setReadingDays as persistReadingDays,
} from '../services/progress-storage';
import {
  getSurahContent,
  getTranslationPreference,
  refreshSurahContent,
  setTranslationPreference,
} from '../services/quranenc-service';
import type { ThemeColors } from '../theme/colors';
import { useTheme } from '../theme/theme-context';
import { createHistoryEntry } from '../types/history';
import type { BanglaProgress } from '../types/progress';
import type { SurahContent, TranslationKey } from '../types/translation';
import { TRANSLATIONS, getTranslationInfo } from '../types/translation';

export default function ReadScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [progress, setProgress] = useState<BanglaProgress | null>(null);
  const [translationKey, setTranslationKey] = useState<TranslationKey | null>(null);
  const [content, setContent] = useState<SurahContent | null>(null);
  const [viewSurah, setViewSurah] = useState(1);
  const [viewAyat, setViewAyat] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [showFootnotes, setShowFootnotes] = useState(false);
  const [isMarking, setIsMarking] = useState(false);
  const loadToken = useRef(0);

  const loadContent = useCallback(
    async (key: TranslationKey, surah: number, ayat: number, refresh = false) => {
      const token = loadToken.current + 1;
      loadToken.current = token;
      setLoading(true);
      setError(null);
      setShowFootnotes(false);
      const result = refresh
        ? await refreshSurahContent(key, surah)
        : await getSurahContent(key, surah);
      if (loadToken.current !== token) {
        return;
      }
      setLoading(false);
      if (result.success) {
        setContent(result.content);
        setFromCache(result.fromCache);
        setViewSurah(surah);
        setViewAyat(ayat);
      } else {
        setContent(null);
        setError(result.error);
        setViewSurah(surah);
        setViewAyat(ayat);
      }
    },
    [],
  );

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      async function load() {
        const [storedProgress, storedKey] = await Promise.all([
          getBanglaProgress(),
          getTranslationPreference(),
        ]);
        if (cancelled) {
          return;
        }
        setProgress(storedProgress);
        setTranslationKey(storedKey);
        await loadContent(storedKey, storedProgress.surah, storedProgress.ayat);
      }
      void load();
      return () => {
        cancelled = true;
      };
    }, [loadContent]),
  );

  const surahMeta = getSurahByNumber(viewSurah);
  const ayatContent = content?.ayat[viewAyat - 1] ?? null;
  const isAtCurrentPosition =
    progress !== null && progress.surah === viewSurah && progress.ayat === viewAyat;
  const translationInfo =
    translationKey === null ? null : getTranslationInfo(translationKey);

  const handleSelectTranslation = useCallback(
    async (key: TranslationKey) => {
      if (key === translationKey) {
        return;
      }
      setTranslationKey(key);
      await setTranslationPreference(key).catch(() => undefined);
      await loadContent(key, viewSurah, viewAyat);
    },
    [translationKey, viewSurah, viewAyat, loadContent],
  );

  const goToAyat = useCallback(
    async (surah: number, ayat: number) => {
      if (translationKey === null) {
        return;
      }
      if (surah === viewSurah && content !== null) {
        setViewAyat(ayat);
        setShowFootnotes(false);
        return;
      }
      await loadContent(translationKey, surah, ayat);
    },
    [translationKey, viewSurah, content, loadContent],
  );

  const handlePrevious = useCallback(async () => {
    if (viewAyat > 1) {
      await goToAyat(viewSurah, viewAyat - 1);
    } else if (viewSurah > 1) {
      await goToAyat(viewSurah - 1, getSurahByNumber(viewSurah - 1).totalAyat);
    }
  }, [viewSurah, viewAyat, goToAyat]);

  const handleNext = useCallback(async () => {
    if (viewAyat < surahMeta.totalAyat) {
      await goToAyat(viewSurah, viewAyat + 1);
    } else if (viewSurah < 114) {
      await goToAyat(viewSurah + 1, 1);
    }
  }, [viewSurah, viewAyat, surahMeta.totalAyat, goToAyat]);

  const handleMarkDone = useCallback(async () => {
    if (progress === null || isMarking || !isAtCurrentPosition) {
      return;
    }
    setIsMarking(true);
    try {
      const todayKey = formatDateKey(new Date());
      const next = advanceAyats(progress, 1);
      if (next === progress) {
        return;
      }
      await persistBanglaProgress(next);
      const currentDays = await getReadingDays();
      await persistReadingDays(recordReadingDay(currentDays, 'bangla', todayKey));
      setProgress(next);
      await appendHistoryEntry(
        createHistoryEntry(
          'bangla',
          progress.surah,
          progress.ayat,
          next.surah,
          next.ayat,
          todayKey,
          new Date().toISOString(),
          { fromCompleted: progress.completed, toCompleted: next.completed },
        ),
      ).catch(() => undefined);
      if (next.completed) {
        Alert.alert(
          'Alhamdulillah',
          'You have completed the Bangla translation track. Start a new cycle from the home screen when you are ready.',
        );
      } else if (translationKey !== null) {
        await loadContent(translationKey, next.surah, next.ayat);
      }
    } catch {
      Alert.alert('Update failed', 'Your progress could not be saved. Please try again.');
    } finally {
      setIsMarking(false);
    }
  }, [progress, isMarking, isAtCurrentPosition, translationKey, loadContent]);

  const handleRetry = useCallback(async () => {
    if (translationKey !== null) {
      await loadContent(translationKey, viewSurah, viewAyat, true);
    }
  }, [translationKey, viewSurah, viewAyat, loadContent]);

  useEffect(() => {
    setShowFootnotes(false);
  }, [viewSurah, viewAyat, translationKey]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.surahArabic}>{surahMeta.nameArabic}</Text>
      <Text style={styles.surahTitle}>
        Surah {viewSurah} · {surahMeta.nameTransliteration} · Ayat {viewAyat} of{' '}
        {surahMeta.totalAyat}
      </Text>
      {progress !== null && !isAtCurrentPosition && (
        <Text style={styles.positionHint}>
          Your Bangla track is at Surah {progress.surah}, Ayat {progress.ayat}. Browsing
          does not change your progress.
        </Text>
      )}

      <View style={styles.pickerRow}>
        {TRANSLATIONS.map((translation) => (
          <Pressable
            key={translation.key}
            style={[
              styles.pickerChip,
              translation.key === translationKey && styles.pickerChipActive,
            ]}
            onPress={() => void handleSelectTranslation(translation.key)}
            accessibilityRole="button"
            accessibilityLabel={`Translation: ${translation.label}`}
          >
            <Text
              style={[
                styles.pickerChipText,
                translation.key === translationKey && styles.pickerChipTextActive,
              ]}
            >
              {translation.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <View style={styles.stateBox}>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.stateText}>Loading ayat…</Text>
        </View>
      ) : error !== null || ayatContent === null ? (
        <View style={styles.stateBox}>
          <Text style={styles.stateText}>
            {error ?? 'This ayat could not be loaded.'}
          </Text>
          <Text style={styles.stateHint}>
            Connect to the internet once to download this surah. After that it stays
            available offline on this device.
          </Text>
          <Pressable style={styles.primaryButton} onPress={() => void handleRetry()}>
            <Text style={styles.primaryButtonLabel}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.arabicText}>{ayatContent.arabicText}</Text>
          <View style={styles.divider} />
          <Text style={styles.translationText}>{ayatContent.translation}</Text>
          {ayatContent.footnotes !== null && (
            <>
              <Pressable
                style={styles.footnoteToggle}
                onPress={() => setShowFootnotes((prev) => !prev)}
                accessibilityRole="button"
                accessibilityLabel={showFootnotes ? 'Hide footnotes' : 'Show footnotes'}
              >
                <Text style={styles.footnoteToggleLabel}>
                  {showFootnotes ? 'টীকা লুকান' : 'টীকা দেখুন'}
                </Text>
              </Pressable>
              {showFootnotes && (
                <Text style={styles.footnoteText}>{ayatContent.footnotes}</Text>
              )}
            </>
          )}
          {translationInfo !== null && (
            <Text style={styles.attribution}>{translationInfo.attribution}</Text>
          )}
          <Text style={styles.cacheHint}>
            {fromCache
              ? 'Saved on this device for offline reading.'
              : 'Downloaded and saved on this device for offline reading.'}
          </Text>
        </View>
      )}

      <View style={styles.navRow}>
        <Pressable
          style={[
            styles.navButton,
            viewSurah === 1 && viewAyat === 1 && styles.navButtonDisabled,
          ]}
          onPress={() => void handlePrevious()}
          disabled={loading || (viewSurah === 1 && viewAyat === 1)}
          accessibilityRole="button"
          accessibilityLabel="Previous ayat"
        >
          <Text style={styles.navButtonLabel}>← Previous</Text>
        </Pressable>
        <Pressable
          style={[
            styles.navButton,
            viewSurah === 114 &&
              viewAyat === surahMeta.totalAyat &&
              styles.navButtonDisabled,
          ]}
          onPress={() => void handleNext()}
          disabled={loading || (viewSurah === 114 && viewAyat === surahMeta.totalAyat)}
          accessibilityRole="button"
          accessibilityLabel="Next ayat"
        >
          <Text style={styles.navButtonLabel}>Next →</Text>
        </Pressable>
      </View>

      {isAtCurrentPosition && progress !== null && !progress.completed && (
        <Pressable
          style={[styles.primaryButton, isMarking && styles.primaryButtonDisabled]}
          onPress={() => void handleMarkDone()}
          disabled={isMarking || loading}
          accessibilityRole="button"
          accessibilityLabel="Mark this ayat done and show the next"
        >
          <Text style={styles.primaryButtonLabel}>
            {isMarking ? 'Saving…' : 'Mark ayat done → next'}
          </Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      padding: 16,
      gap: 12,
      backgroundColor: colors.background,
      flexGrow: 1,
    },
    surahArabic: {
      fontSize: 28,
      fontWeight: '700',
      color: colors.textPrimary,
      textAlign: 'center',
    },
    surahTitle: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.textSecondary,
      textAlign: 'center',
    },
    positionHint: {
      fontSize: 13,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    pickerRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      justifyContent: 'center',
    },
    pickerChip: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 8,
      backgroundColor: colors.surface,
    },
    pickerChipActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    pickerChipText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    pickerChipTextActive: {
      color: colors.accentText,
    },
    stateBox: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 20,
      gap: 10,
      alignItems: 'center',
    },
    stateText: {
      fontSize: 15,
      color: colors.textPrimary,
      textAlign: 'center',
    },
    stateHint: {
      fontSize: 13,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      gap: 12,
    },
    arabicText: {
      fontSize: 26,
      lineHeight: 44,
      color: colors.textPrimary,
      textAlign: 'right',
      writingDirection: 'rtl',
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
    },
    translationText: {
      fontSize: 17,
      lineHeight: 28,
      color: colors.textPrimary,
    },
    footnoteToggle: {
      alignSelf: 'flex-start',
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    footnoteToggleLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.accent,
    },
    footnoteText: {
      fontSize: 14,
      lineHeight: 23,
      color: colors.textSecondary,
    },
    attribution: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    cacheHint: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    navRow: {
      flexDirection: 'row',
      gap: 12,
    },
    navButton: {
      flex: 1,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingVertical: 12,
      alignItems: 'center',
      backgroundColor: colors.surface,
    },
    navButtonDisabled: {
      opacity: 0.4,
    },
    navButtonLabel: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    primaryButton: {
      backgroundColor: colors.accent,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: 'center',
    },
    primaryButtonDisabled: {
      opacity: 0.5,
    },
    primaryButtonLabel: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.accentText,
    },
  });
}
