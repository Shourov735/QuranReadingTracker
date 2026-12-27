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
import { Ionicons } from '@expo/vector-icons';
import { Chip, OrnamentDivider, PrimaryButton } from '../components/ui';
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
import { fonts } from '../theme/fonts';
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
      <OrnamentDivider />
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
          <Ionicons name="chevron-back" size={18} color={colors.textPrimary} />
          <Text style={styles.navButtonLabel}>Previous</Text>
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
          <Text style={styles.navButtonLabel}>Next</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textPrimary} />
        </Pressable>
      </View>

      {isAtCurrentPosition && progress !== null && !progress.completed && (
        <PrimaryButton
          label={isMarking ? 'Saving…' : 'Mark ruku done'}
          icon="checkmark-circle-outline"
          onPress={() => void handleMarkDone()}
          disabled={isMarking || loading}
          accessibilityLabel="Mark ruku done and show the next"
        />
      )}
    </ScrollView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      padding: 18,
      paddingBottom: 32,
      gap: 14,
      backgroundColor: colors.background,
      flexGrow: 1,
    },
    surahArabic: {
      fontFamily: fonts.arabicBold,
      fontSize: 34,
      color: colors.textPrimary,
      textAlign: 'center',
    },
    surahTitle: {
      fontFamily: fonts.uiSemiBold,
      fontSize: 15,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    rangeLine: {
      fontFamily: fonts.uiSemiBold,
      fontSize: 14,
      color: colors.textPrimary,
      textAlign: 'center',
    },
    positionHint: {
      fontFamily: fonts.ui,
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
      fontFamily: fonts.uiSemiBold,
      fontSize: 13,
      color: colors.accent,
    },
    stateBox: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 20,
      gap: 10,
      alignItems: 'center',
    },
    stateText: {
      fontFamily: fonts.ui,
      fontSize: 15,
      color: colors.textPrimary,
      textAlign: 'center',
    },
    stateHint: {
      fontFamily: fonts.ui,
      fontSize: 13,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    card: {
      backgroundColor: colors.surface,
      borderTopWidth: 3,
      borderTopColor: colors.gold,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.08,
      shadowRadius: 10,
      elevation: 2,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      gap: 16,
    },
    ayatBlock: {
      gap: 6,
    },
    ayatNumber: {
      fontFamily: fonts.uiBold,
      fontSize: 12,
      color: colors.textSecondary,
    },
    arabicText: {
      fontFamily: fonts.arabic,
      fontSize: 30,
      lineHeight: 50,
      color: colors.textPrimary,
      textAlign: 'right',
      writingDirection: 'rtl',
    },
    translationText: {
      fontFamily: fonts.ui,
      fontSize: 15,
      lineHeight: 25,
      color: colors.textSecondary,
    },
    attribution: {
      fontFamily: fonts.ui,
      fontSize: 12,
      color: colors.textSecondary,
    },
    cacheHint: {
      fontFamily: fonts.ui,
      fontSize: 12,
      color: colors.textSecondary,
    },
    navRow: {
      flexDirection: 'row',
      gap: 12,
    },
    navButton: {
      flex: 1,
      flexDirection: 'row',
      gap: 6,
      minHeight: 52,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      paddingVertical: 12,
      alignItems: 'center',
      backgroundColor: colors.surface,
    },
    navButtonDisabled: {
      opacity: 0.4,
    },
    navButtonLabel: {
      fontFamily: fonts.uiSemiBold,
      fontSize: 14,
      color: colors.textPrimary,
    },
    primaryButton: {
      backgroundColor: colors.accent,
      borderRadius: 16,
      paddingVertical: 14,
      alignItems: 'center',
    },
    primaryButtonDisabled: {
      opacity: 0.5,
    },
    primaryButtonLabel: {
      fontFamily: fonts.uiBold,
      fontSize: 15,
      color: colors.accentText,
    },
  });
}
