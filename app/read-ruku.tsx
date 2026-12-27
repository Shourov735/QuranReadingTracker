import { useCallback, useMemo, useRef, useState } from 'react';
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
  RUKU_BOUNDARIES_LICENSE,
  RUKU_BOUNDARIES_SOURCE,
  getRukuRange,
} from '../data/ruku-boundaries';
import {
  advanceRuku,
  formatDateKey,
  recordReadingDay,
} from '../domain/progress-logic';
import { appendHistoryEntry } from '../services/history-storage';
import {
  getArabicProgress,
  getReadingDays,
  setArabicProgress as persistArabicProgress,
  setReadingDays as persistReadingDays,
} from '../services/progress-storage';
import {
  getSurahContent,
  getTranslationPreference,
  refreshSurahContent,
} from '../services/quranenc-service';
import type { ThemeColors } from '../theme/colors';
import { useTheme } from '../theme/theme-context';
import { createHistoryEntry } from '../types/history';
import type { ArabicProgress } from '../types/progress';
import type { SurahContent, TranslationKey } from '../types/translation';
import { getTranslationInfo } from '../types/translation';

export default function ReadRukuScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [progress, setProgress] = useState<ArabicProgress | null>(null);
  const [translationKey, setTranslationKey] = useState<TranslationKey | null>(null);
  const [content, setContent] = useState<SurahContent | null>(null);
  const [viewSurah, setViewSurah] = useState(1);
  const [viewRuku, setViewRuku] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const [isMarking, setIsMarking] = useState(false);
  const loadToken = useRef(0);

  const loadContent = useCallback(
    async (key: TranslationKey, surah: number, ruku: number, refresh = false) => {
      const token = loadToken.current + 1;
      loadToken.current = token;
      setLoading(true);
      setError(null);
      const result = refresh
        ? await refreshSurahContent(key, surah)
        : await getSurahContent(key, surah);
      if (loadToken.current !== token) {
        return;
      }
      setLoading(false);
      setViewSurah(surah);
      setViewRuku(ruku);
      if (result.success) {
        setContent(result.content);
        setFromCache(result.fromCache);
      } else {
        setContent(null);
        setError(result.error);
      }
    },
    [],
  );

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      async function load() {
        const [storedProgress, storedKey] = await Promise.all([
          getArabicProgress(),
          getTranslationPreference(),
        ]);
        if (cancelled) {
          return;
        }
        setProgress(storedProgress);
        setTranslationKey(storedKey);
        await loadContent(storedKey, storedProgress.surah, storedProgress.ruku);
      }
      void load();
      return () => {
        cancelled = true;
      };
    }, [loadContent]),
  );

  const surahMeta = getSurahByNumber(viewSurah);
  const range = getRukuRange(viewSurah, viewRuku);
  const rukuAyat =
    content === null ? [] : content.ayat.slice(range.startAyat - 1, range.endAyat);
  const isAtCurrentPosition =
    progress !== null && progress.surah === viewSurah && progress.ruku === viewRuku;
  const translationInfo =
    translationKey === null ? null : getTranslationInfo(translationKey);

  const goToRuku = useCallback(
    async (surah: number, ruku: number) => {
      if (translationKey === null) {
        return;
      }
      if (surah === viewSurah && content !== null) {
        setViewRuku(ruku);
        return;
      }
      await loadContent(translationKey, surah, ruku);
    },
    [translationKey, viewSurah, content, loadContent],
  );

  const handlePrevious = useCallback(async () => {
    if (viewRuku > 1) {
      await goToRuku(viewSurah, viewRuku - 1);
    } else if (viewSurah > 1) {
      await goToRuku(viewSurah - 1, getSurahByNumber(viewSurah - 1).totalRuku);
    }
  }, [viewSurah, viewRuku, goToRuku]);

  const handleNext = useCallback(async () => {
    if (viewRuku < surahMeta.totalRuku) {
      await goToRuku(viewSurah, viewRuku + 1);
    } else if (viewSurah < 114) {
      await goToRuku(viewSurah + 1, 1);
    }
  }, [viewSurah, viewRuku, surahMeta.totalRuku, goToRuku]);

  const handleMarkDone = useCallback(async () => {
    if (progress === null || isMarking || !isAtCurrentPosition) {
      return;
    }
    setIsMarking(true);
    try {
      const todayKey = formatDateKey(new Date());
      const next = advanceRuku(progress);
      if (next === progress) {
        return;
      }
      await persistArabicProgress(next);
      const currentDays = await getReadingDays();
      await persistReadingDays(recordReadingDay(currentDays, 'arabic', todayKey));
      setProgress(next);
      await appendHistoryEntry(
        createHistoryEntry(
          'arabic',
          progress.surah,
          progress.ruku,
          next.surah,
          next.ruku,
          todayKey,
          new Date().toISOString(),
          { fromCompleted: progress.completed, toCompleted: next.completed },
        ),
      ).catch(() => undefined);
      if (next.completed) {
        Alert.alert(
          'Alhamdulillah',
          'You have completed the Arabic track. Start a new cycle from the home screen when you are ready.',
        );
      } else if (translationKey !== null) {
        await loadContent(translationKey, next.surah, next.ruku);
      }
    } catch {
      Alert.alert('Update failed', 'Your progress could not be saved. Please try again.');
    } finally {
      setIsMarking(false);
    }
  }, [progress, isMarking, isAtCurrentPosition, translationKey, loadContent]);

  const handleRetry = useCallback(async () => {
    if (translationKey !== null) {
      await loadContent(translationKey, viewSurah, viewRuku, true);
    }
  }, [translationKey, viewSurah, viewRuku, loadContent]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.surahArabic}>{surahMeta.nameArabic}</Text>
      <Text style={styles.surahTitle}>
        Surah {viewSurah} · {surahMeta.nameTransliteration} · Ruku {viewRuku} of{' '}
        {surahMeta.totalRuku}
      </Text>
      <Text style={styles.rangeLine}>
        Ayat {range.startAyat}–{range.endAyat} ({range.endAyat - range.startAyat + 1}{' '}
        ayat)
      </Text>
      {progress !== null && !isAtCurrentPosition && (
        <Text style={styles.positionHint}>
          Your Arabic track is at Surah {progress.surah}, Ruku {progress.ruku}. Browsing
          does not change your progress.
        </Text>
      )}

      <Pressable
        style={styles.toggleChip}
        onPress={() => setShowTranslation((prev) => !prev)}
        accessibilityRole="button"
        accessibilityLabel={showTranslation ? 'Hide Bangla translation' : 'Show Bangla translation'}
      >
        <Text style={styles.toggleChipLabel}>
          {showTranslation ? 'বাংলা অনুবাদ লুকান' : 'বাংলা অনুবাদ দেখুন'}
        </Text>
      </Pressable>

      {loading ? (
        <View style={styles.stateBox}>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.stateText}>Loading ruku…</Text>
        </View>
      ) : error !== null || content === null ? (
        <View style={styles.stateBox}>
          <Text style={styles.stateText}>{error ?? 'This ruku could not be loaded.'}</Text>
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
          {rukuAyat.map((ayat) => (
            <View key={ayat.aya} style={styles.ayatBlock}>
              <Text style={styles.ayatNumber}>Ayat {ayat.aya}</Text>
              <Text style={styles.arabicText}>{ayat.arabicText}</Text>
              {showTranslation && (
                <Text style={styles.translationText}>{ayat.translation}</Text>
              )}
            </View>
          ))}
          {showTranslation && translationInfo !== null && (
            <Text style={styles.attribution}>{translationInfo.attribution}</Text>
          )}
          <Text style={styles.attribution}>
            Ruku boundaries: {RUKU_BOUNDARIES_SOURCE} ({RUKU_BOUNDARIES_LICENSE})
          </Text>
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
            viewSurah === 1 && viewRuku === 1 && styles.navButtonDisabled,
          ]}
          onPress={() => void handlePrevious()}
          disabled={loading || (viewSurah === 1 && viewRuku === 1)}
          accessibilityRole="button"
          accessibilityLabel="Previous ruku"
        >
          <Text style={styles.navButtonLabel}>← Previous</Text>
        </Pressable>
        <Pressable
          style={[
            styles.navButton,
            viewSurah === 114 &&
              viewRuku === surahMeta.totalRuku &&
              styles.navButtonDisabled,
          ]}
          onPress={() => void handleNext()}
          disabled={loading || (viewSurah === 114 && viewRuku === surahMeta.totalRuku)}
          accessibilityRole="button"
          accessibilityLabel="Next ruku"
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
          accessibilityLabel="Mark this ruku done and show the next"
        >
          <Text style={styles.primaryButtonLabel}>
            {isMarking ? 'Saving…' : 'Mark ruku done → next'}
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
    rangeLine: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.textPrimary,
      textAlign: 'center',
    },
    positionHint: {
      fontSize: 13,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    toggleChip: {
      alignSelf: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 8,
      backgroundColor: colors.surface,
    },
    toggleChipLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.accent,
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
      gap: 16,
    },
    ayatBlock: {
      gap: 6,
    },
    ayatNumber: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    arabicText: {
      fontSize: 24,
      lineHeight: 42,
      color: colors.textPrimary,
      textAlign: 'right',
      writingDirection: 'rtl',
    },
    translationText: {
      fontSize: 15,
      lineHeight: 25,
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
