import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { formatDateKey } from '../domain/progress-logic';
import { getDailyHadith } from '../services/hadeethenc-service';
import type { ThemeColors } from '../theme/colors';
import { useTheme } from '../theme/theme-context';
import type { DailyHadith } from '../types/hadith';

export default function DailyHadithCard() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [hadith, setHadith] = useState<DailyHadith | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await getDailyHadith(formatDateKey(new Date()));
    setLoading(false);
    if (result.success) {
      setHadith(result.hadith);
    } else {
      setError(result.error);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>আজকের হাদীস · Hadith of the Day</Text>
      {loading ? (
        <View style={styles.stateRow}>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.stateText}>Loading…</Text>
        </View>
      ) : error !== null || hadith === null ? (
        <>
          <Text style={styles.stateText}>
            {error ?? 'Today\'s hadith could not be loaded.'}
          </Text>
          <Pressable
            style={styles.retryButton}
            onPress={() => void load()}
            accessibilityRole="button"
            accessibilityLabel="Retry loading hadith of the day"
          >
            <Text style={styles.retryButtonLabel}>Try again</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={styles.hadeethText}>{hadith.hadeeth}</Text>
          {(hadith.attribution.length > 0 || hadith.grade.length > 0) && (
            <Text style={styles.metaLine}>
              {[hadith.attribution, hadith.grade].filter(Boolean).join(' · ')}
            </Text>
          )}
          {hadith.explanation.length > 0 && (
            <>
              <Pressable
                style={styles.toggleChip}
                onPress={() => setShowExplanation((prev) => !prev)}
                accessibilityRole="button"
                accessibilityLabel={
                  showExplanation ? 'Hide explanation' : 'Show explanation'
                }
              >
                <Text style={styles.toggleChipLabel}>
                  {showExplanation ? 'ব্যাখ্যা লুকান' : 'ব্যাখ্যা দেখুন'}
                </Text>
              </Pressable>
              {showExplanation && (
                <Text style={styles.explanationText}>{hadith.explanation}</Text>
              )}
            </>
          )}
          <Text style={styles.attribution}>উৎস: HadeethEnc.com</Text>
        </>
      )}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      gap: 10,
    },
    cardTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    stateRow: {
      flexDirection: 'row',
      gap: 10,
      alignItems: 'center',
    },
    stateText: {
      fontSize: 14,
      color: colors.textSecondary,
    },
    hadeethText: {
      fontSize: 16,
      lineHeight: 27,
      color: colors.textPrimary,
    },
    metaLine: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    toggleChip: {
      alignSelf: 'flex-start',
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    toggleChipLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.accent,
    },
    explanationText: {
      fontSize: 14,
      lineHeight: 23,
      color: colors.textSecondary,
    },
    attribution: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    retryButton: {
      alignSelf: 'flex-start',
      borderWidth: 1,
      borderColor: colors.accent,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    retryButtonLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.accent,
    },
  });
}
