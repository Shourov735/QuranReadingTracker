import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ProgressCard from '../components/ProgressCard';
import { SectionHeader } from '../components/ui';
import { fonts } from '../theme/fonts';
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

const navigationLinks: { href: '/update-arabic' | '/update-bangla' | '/history' | '/settings'; label: string; icon: 'create-outline' | 'time-outline' | 'settings-outline' }[] = [
  { href: '/update-arabic', label: 'Update Arabic', icon: 'create-outline' },
  { href: '/update-bangla', label: 'Update Bangla', icon: 'create-outline' },
  { href: '/history', label: 'History', icon: 'time-outline' },
  { href: '/settings', label: 'Settings', icon: 'settings-outline' },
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
  const todayKey = formatDateKey(new Date());
  const today = readingDays[todayKey];
  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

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
      <View style={styles.header}>
        <Text style={styles.greeting}>আসসালামু আলাইকুম</Text>
        <Text style={styles.headerDate}>{todayLabel}</Text>
        <Text style={styles.headerSubtitle}>আজকের কুরআন পাঠ চালিয়ে যান</Text>
      </View>

      <View style={styles.streakHero}>
        <View style={styles.streakIconWrap}>
          <Ionicons name="flame" size={30} color={colors.gold} />
        </View>
        <View style={styles.streakTextWrap}>
          <Text style={styles.streakNumber}>
            {streak} <Text style={styles.streakUnit}>day streak</Text>
          </Text>
          <Text style={styles.streakHint}>
            {today?.arabicUpdated && today?.banglaUpdated
              ? 'আজ দুটি ট্র্যাকই সম্পন্ন — আলহামদুলিল্লাহ'
              : 'Read both tracks today to keep the streak'}
          </Text>
          <View style={styles.todayRow}>
            <View style={styles.todayPill}>
              <Ionicons
                name={today?.arabicUpdated ? 'checkmark-circle' : 'ellipse-outline'}
                size={16}
                color={today?.arabicUpdated ? colors.gold : colors.heroTextSecondary}
              />
              <Text style={styles.todayPillLabel}>Arabic</Text>
            </View>
            <View style={styles.todayPill}>
              <Ionicons
                name={today?.banglaUpdated ? 'checkmark-circle' : 'ellipse-outline'}
                size={16}
                color={today?.banglaUpdated ? colors.gold : colors.heroTextSecondary}
              />
              <Text style={styles.todayPillLabel}>Bangla</Text>
            </View>
          </View>
        </View>
      </View>

      <SectionHeader icon="book-outline" title="Today's Reading" />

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
        readLabel="Read current ruku"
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
        readLabel="Read current ayat"
      />

      <DailyHadithCard />

      <View style={styles.navigationSection}>
        <SectionHeader icon="apps-outline" title="More" />
        <View style={styles.navigationGrid}>
          {navigationLinks.map((link) => (
              <Pressable
                key={link.href}
                onPress={() => router.push(link.href)}
                style={({ pressed }) => [
                  styles.navigationTile,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={link.label}
              >
                <View style={styles.navigationIcon}>
                  <Ionicons name={link.icon} size={22} color={colors.primary} />
                </View>
                <Text style={styles.navigationLinkLabel}>{link.label}</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
              </Pressable>
          ))}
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
      padding: 18,
      paddingBottom: 32,
      gap: 16,
    },
    loadingContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.background,
    },
    header: {
      gap: 2,
      paddingTop: 4,
    },
    greeting: {
      fontFamily: fonts.uiBold,
      fontSize: 27,
      color: colors.textPrimary,
    },
    headerDate: {
      fontFamily: fonts.uiSemiBold,
      fontSize: 14,
      color: colors.goldText,
    },
    headerSubtitle: {
      fontFamily: fonts.ui,
      fontSize: 15,
      color: colors.textSecondary,
    },
    streakHero: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16,
      backgroundColor: colors.heroBackground,
      borderRadius: 24,
      padding: 20,
      shadowColor: colors.primaryDark,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.28,
      shadowRadius: 12,
      elevation: 4,
    },
    streakIconWrap: {
      width: 60,
      height: 60,
      borderRadius: 20,
      backgroundColor: 'rgba(255,255,255,0.14)',
      borderWidth: 1,
      borderColor: 'rgba(201,162,39,0.55)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    streakTextWrap: {
      flex: 1,
      gap: 4,
    },
    streakNumber: {
      fontFamily: fonts.uiBold,
      fontSize: 34,
      color: colors.heroText,
    },
    streakUnit: {
      fontFamily: fonts.uiSemiBold,
      fontSize: 16,
      color: colors.heroTextSecondary,
    },
    streakHint: {
      fontFamily: fonts.ui,
      fontSize: 14,
      lineHeight: 20,
      color: colors.heroTextSecondary,
    },
    todayRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 4,
    },
    todayPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: 'rgba(255,255,255,0.13)',
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    todayPillLabel: {
      fontFamily: fonts.uiSemiBold,
      fontSize: 13,
      color: colors.heroText,
    },
    navigationSection: {
      gap: 12,
    },
    navigationGrid: {
      gap: 10,
    },
    navigationTile: {
      minHeight: 60,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 12,
      paddingHorizontal: 14,
    },
    navigationIcon: {
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    navigationLinkLabel: {
      flex: 1,
      fontFamily: fonts.uiSemiBold,
      fontSize: 16,
      color: colors.textPrimary,
    },
    pressed: {
      opacity: 0.82,
      transform: [{ scale: 0.99 }],
    },
  });
}
