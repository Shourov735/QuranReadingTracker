import { useCallback, useMemo, useState } from 'react';
import { Link, useFocusEffect, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import ProgressCard from '../components/ProgressCard';
import DailyHadithCard from '../components/DailyHadithCard';
import { getSurahByNumber } from '../data/quran-metadata';
import type { ThemeColors } from '../theme/colors';
import { useTheme } from '../theme/theme-context';
import {
  advanceAyat,
  advanceAyats,
  advanceRuku,
  calculateStreak,
  calculateTrackProgress,
  formatDateKey,
  recordReadingDay,
  resetArabicProgress,
  resetBanglaProgress,
} from '../domain/progress-logic';
import {
  getArabicProgress,
  getBanglaProgress,
  getReadingDays,
  setArabicProgress as persistArabicProgress,
  setBanglaProgress as persistBanglaProgress,
  setReadingDays as persistReadingDays,
} from '../services/progress-storage';
import { appendHistoryEntry } from '../services/history-storage';
import type { ArabicProgress, BanglaProgress, ReadingDays } from '../types/progress';
import { createHistoryEntry } from '../types/history';

const navigationLinks = [
  { href: '/update-arabic', label: 'Update Arabic Reading' },
  { href: '/update-bangla', label: 'Update Bangla Reading' },
  { href: '/history', label: 'View History' },
  { href: '/settings', label: 'Settings' },
] as const;

export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [arabicProgress, setArabicProgress] = useState<ArabicProgress | null>(null);
  const [banglaProgress, setBanglaProgress] = useState<BanglaProgress | null>(null);
  const [readingDays, setReadingDays] = useState<ReadingDays>({});
  const [isUpdatingArabic, setIsUpdatingArabic] = useState(false);
  const [isUpdatingBangla, setIsUpdatingBangla] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const [arabic, bangla, days] = await Promise.all([
          getArabicProgress(),
          getBanglaProgress(),
          getReadingDays(),
        ]);
        if (active) {
          setArabicProgress(arabic);
          setBanglaProgress(bangla);
          setReadingDays(days);
        }
      })();
      return () => {
        active = false;
      };
    }, []),
  );

  const handleMarkArabicDone = useCallback(async () => {
    if (arabicProgress === null || isUpdatingArabic) {
      return;
    }
    setIsUpdatingArabic(true);
    try {
      const todayKey = formatDateKey(new Date());
      const next = advanceRuku(arabicProgress);
      if (next === arabicProgress) {
        return;
      }
      await persistArabicProgress(next);
      const currentDays = await getReadingDays();
      const nextDays = recordReadingDay(currentDays, 'arabic', todayKey);
      await persistReadingDays(nextDays);
      setArabicProgress(next);
      setReadingDays(nextDays);
      await appendHistoryEntry(
        createHistoryEntry(
          'arabic',
          arabicProgress.surah,
          arabicProgress.ruku,
          next.surah,
          next.ruku,
          todayKey,
          new Date().toISOString(),
          { fromCompleted: arabicProgress.completed, toCompleted: next.completed },
        ),
      ).catch(() => undefined);
    } catch {
      Alert.alert('Update failed', 'Your progress could not be saved. Please try again.');
    } finally {
      setIsUpdatingArabic(false);
    }
  }, [arabicProgress, isUpdatingArabic]);

  const handleMarkBanglaDone = useCallback(
    async (count: number = 1) => {
      if (banglaProgress === null || isUpdatingBangla) {
        return;
      }
      setIsUpdatingBangla(true);
      try {
        const todayKey = formatDateKey(new Date());
        const next = advanceAyats(banglaProgress, count);
        if (next === banglaProgress) {
          return;
        }
        await persistBanglaProgress(next);
        const currentDays = await getReadingDays();
        const nextDays = recordReadingDay(currentDays, 'bangla', todayKey);
        await persistReadingDays(nextDays);
        setBanglaProgress(next);
        setReadingDays(nextDays);
        await appendHistoryEntry(
          createHistoryEntry(
            'bangla',
            banglaProgress.surah,
            banglaProgress.ayat,
            next.surah,
            next.ayat,
            todayKey,
            new Date().toISOString(),
            { fromCompleted: banglaProgress.completed, toCompleted: next.completed },
          ),
        ).catch(() => undefined);
      } catch {
        Alert.alert('Update failed', 'Your progress could not be saved. Please try again.');
      } finally {
        setIsUpdatingBangla(false);
      }
    },
    [banglaProgress, isUpdatingBangla],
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
      Alert.alert(
        `Start a new ${trackLabel} cycle?`,
        'Reading progress will restart at Surah 1. The lifetime completed count is kept.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Reset', style: 'destructive', onPress: () => void performReset(track) },
        ],
      );
    },
    [performReset],
  );

  if (arabicProgress === null || banglaProgress === null) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const arabicSurah = getSurahByNumber(arabicProgress.surah);
  const banglaSurah = getSurahByNumber(banglaProgress.surah);
  const streak = calculateStreak(Object.values(readingDays));

  const arabicStats = calculateTrackProgress(
    'arabic',
    arabicProgress.surah,
    arabicProgress.ruku,
    arabicProgress.completed,
  );
  const banglaStats = calculateTrackProgress(
    'bangla',
    banglaProgress.surah,
    banglaProgress.ayat,
    banglaProgress.completed,
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.streakBanner}>
        <Text style={styles.streakNumber}>{streak}</Text>
        <View>
          <Text style={styles.streakLabel}>Day Streak</Text>
          <Text style={styles.streakHint}>Both tracks updated on the same day</Text>
        </View>
      </View>

      <ProgressCard
        title="Arabic Reading"
        trackName="Arabic"
        surahNumber={arabicSurah.number}
        surahArabicName={arabicSurah.nameArabic}
        surahTransliteration={arabicSurah.nameTransliteration}
        positionLabel="Ruku"
        position={arabicProgress.ruku}
        positionTotal={arabicSurah.totalRuku}
        completed={arabicProgress.completed}
        completedCount={arabicProgress.completedCount}
        lastUpdatedAt={arabicProgress.lastUpdatedAt}
        surahPercent={arabicStats.surahPercent}
        totalQuranPercent={arabicStats.totalQuranPercent}
        disabled={isUpdatingArabic}
        onMarkDone={() => void handleMarkArabicDone()}
        onReset={() => confirmReset('arabic')}
        onRead={() => router.push('/read-ruku')}
        readLabel="📖 Read current ruku"
      />

      <ProgressCard
        title="Bangla Reading"
        trackName="Bangla"
        surahNumber={banglaSurah.number}
        surahArabicName={banglaSurah.nameArabic}
        surahTransliteration={banglaSurah.nameTransliteration}
        positionLabel="Ayat"
        position={banglaProgress.ayat}
        positionTotal={banglaSurah.totalAyat}
        completed={banglaProgress.completed}
        completedCount={banglaProgress.completedCount}
        lastUpdatedAt={banglaProgress.lastUpdatedAt}
        surahPercent={banglaStats.surahPercent}
        totalQuranPercent={banglaStats.totalQuranPercent}
        disabled={isUpdatingBangla}
        allowStepper={true}
        onMarkDone={(step) => void handleMarkBanglaDone(step)}
        onReset={() => confirmReset('bangla')}
        onRead={() => router.push('/read')}
      />

      <DailyHadithCard />

      <View style={styles.navigationSection}>
        <Text style={styles.navigationTitle}>More</Text>
        {navigationLinks.map((link) => (
          <Link key={link.href} href={link.href} asChild>
            <Pressable style={styles.navigationLink}>
              <Text style={styles.navigationLinkLabel}>{link.label}</Text>
            </Pressable>
          </Link>
        ))}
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
      gap: 16,
    },
    loadingContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    streakBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16,
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
    },
    streakNumber: {
      fontSize: 40,
      fontWeight: '800',
      color: colors.accent,
    },
    streakLabel: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    streakHint: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 2,
    },
    navigationSection: {
      gap: 8,
    },
    navigationTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textSecondary,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    navigationLink: {
      backgroundColor: colors.surface,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 14,
      paddingHorizontal: 16,
    },
    navigationLinkLabel: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.accent,
      textAlign: 'center',
    },
  });
}
