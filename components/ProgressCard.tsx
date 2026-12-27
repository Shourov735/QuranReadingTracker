import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, PrimaryButton, ProgressBar } from './ui';
import { fonts } from '../theme/fonts';
import type { ThemeColors } from '../theme/colors';
import { useTheme } from '../theme/theme-context';

interface ProgressCardProps {
  title: string;
  trackName: string;
  surahNumber: number;
  surahArabicName: string;
  surahTransliteration: string;
  positionLabel: string;
  position: number;
  positionTotal: number;
  completed: boolean;
  completedCount: number;
  lastUpdatedAt: string | null;
  surahPercent: number;
  totalQuranPercent: number;
  disabled?: boolean;
  allowStepper?: boolean;
  onMarkDone: (step: number) => void;
  onReset: () => void;
  onRead?: () => void;
  readLabel?: string;
}

export default function ProgressCard({
  title,
  trackName,
  surahNumber,
  surahArabicName,
  surahTransliteration,
  positionLabel,
  position,
  positionTotal,
  completed,
  completedCount,
  lastUpdatedAt,
  surahPercent,
  totalQuranPercent,
  disabled = false,
  allowStepper = false,
  onMarkDone,
  onReset,
  onRead,
  readLabel = 'Read current ayat',
}: ProgressCardProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [step, setStep] = useState(1);

  const handleDecrementStep = () => {
    setStep((prev) => Math.max(1, prev - 1));
  };

  const handleIncrementStep = () => {
    setStep((prev) => Math.min(50, prev + 1));
  };

  return (
    <Card style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.trackBadge}>
          <Ionicons
            name={allowStepper ? 'language-outline' : 'book-outline'}
            size={15}
            color={colors.onPrimarySoft}
          />
          <Text style={styles.trackBadgeLabel}>{trackName}</Text>
        </View>
        <Text style={styles.cardTitle}>{title}</Text>
      </View>
      {completed ? (
        <View style={styles.completedSection}>
          <View style={styles.completedIcon}>
            <Ionicons name="ribbon-outline" size={30} color={colors.goldText} />
          </View>
          <Text style={styles.completedTitle}>
            Alhamdulillah — you've completed the Quran in {trackName}
          </Text>
          <Text style={styles.completedCount}>
            Completed {completedCount} time{completedCount === 1 ? '' : 's'}
          </Text>
          <Pressable
            style={({ pressed }) => [styles.resetButton, pressed && styles.pressed]}
            onPress={onReset}
            accessibilityRole="button"
            accessibilityLabel={`Start new ${trackName} cycle`}
          >
            <Ionicons name="refresh-outline" size={18} color={colors.destructiveText} />
            <Text style={styles.resetButtonLabel}>Start New Cycle</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.progressSection}>
          <View style={styles.surahRow}>
            <View style={styles.surahTextWrap}>
              <Text style={styles.surahTransliteration}>{surahTransliteration}</Text>
              <Text style={styles.positionLine}>
                Surah {surahNumber} · {positionLabel} {position} of {positionTotal}
              </Text>
            </View>
            <Text style={styles.surahArabic}>{surahArabicName}</Text>
          </View>

          <View style={styles.meterContainer}>
            <View style={styles.meterHeader}>
              <Text style={styles.meterLabel}>Surah progress</Text>
              <Text style={styles.meterValue}>{surahPercent}%</Text>
            </View>
            <ProgressBar percent={surahPercent} gold />
          </View>

          <View style={styles.meterContainer}>
            <View style={styles.meterHeader}>
              <Text style={styles.meterLabel}>Total Quran progress</Text>
              <Text style={styles.meterValue}>{totalQuranPercent}%</Text>
            </View>
            <ProgressBar percent={totalQuranPercent} />
          </View>

          <View style={styles.lastUpdatedRow}>
            <Ionicons name="time-outline" size={15} color={colors.textSecondary} />
            <Text style={styles.lastUpdated}>
              Last updated: {formatLastUpdated(lastUpdatedAt)}
            </Text>
          </View>

          {allowStepper && (
            <View style={styles.stepperContainer}>
              <Text style={styles.stepperLabel}>Increment amount</Text>
              <View style={styles.stepperRow}>
                <Pressable
                  style={({ pressed }) => [styles.stepButton, pressed && styles.pressed]}
                  onPress={handleDecrementStep}
                  disabled={disabled || step <= 1}
                  accessibilityRole="button"
                  accessibilityLabel="Decrease increment"
                >
                  <Ionicons name="remove" size={20} color={colors.textPrimary} />
                </Pressable>
                <View style={styles.stepDisplay}>
                  <Text style={styles.stepDisplayText}>+{step}</Text>
                </View>
                <Pressable
                  style={({ pressed }) => [styles.stepButton, pressed && styles.pressed]}
                  onPress={handleIncrementStep}
                  disabled={disabled || step >= 50}
                  accessibilityRole="button"
                  accessibilityLabel="Increase increment"
                >
                  <Ionicons name="add" size={20} color={colors.textPrimary} />
                </Pressable>

                <View style={styles.presetGroup}>
                  {[1, 5, 10].map((preset) => (
                    <Pressable
                      key={preset}
                      style={({ pressed }) => [
                        styles.presetChip,
                        step === preset && styles.presetChipActive,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => setStep(preset)}
                      disabled={disabled}
                      accessibilityRole="button"
                      accessibilityLabel={`Set increment to ${preset}`}
                      accessibilityState={{ selected: step === preset }}
                    >
                      <Text
                        style={[
                          styles.presetChipText,
                          step === preset && styles.presetChipTextActive,
                        ]}
                      >
                        +{preset}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>
          )}

          {onRead !== undefined && (
            <Pressable
              style={({ pressed }) => [styles.readButton, pressed && styles.pressed]}
              onPress={onRead}
              accessibilityRole="button"
              accessibilityLabel={readLabel}
            >
              <Ionicons name="book-outline" size={19} color={colors.primary} />
              <Text style={styles.readButtonLabel}>{readLabel}</Text>
              <Ionicons name="chevron-forward" size={17} color={colors.primary} />
            </Pressable>
          )}

          <PrimaryButton
            label={
              allowStepper && step > 1
                ? `Mark +${step} ${positionLabel}s done`
                : `Mark ${positionLabel} done`
            }
            icon="checkmark-circle-outline"
            onPress={() => onMarkDone(allowStepper ? step : 1)}
            disabled={disabled}
          />
        </View>
      )}
    </Card>
  );
}

function formatLastUpdated(iso: string | null): string {
  if (iso === null) {
    return 'Never';
  }
  const updated = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (isSameLocalDay(updated, today)) {
    return 'Today';
  }
  if (isSameLocalDay(updated, yesterday)) {
    return 'Yesterday';
  }
  return updated.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      borderTopWidth: 3,
      borderTopColor: colors.gold,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    trackBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.primarySoft,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    trackBadgeLabel: {
      fontFamily: fonts.uiBold,
      fontSize: 12,
      color: colors.onPrimarySoft,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
    },
    cardTitle: {
      fontFamily: fonts.uiBold,
      fontSize: 17,
      color: colors.textPrimary,
    },
    progressSection: {
      gap: 12,
    },
    surahRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    surahTextWrap: {
      flex: 1,
      gap: 2,
    },
    surahArabic: {
      fontFamily: fonts.arabicBold,
      fontSize: 30,
      lineHeight: 42,
      color: colors.primary,
      textAlign: 'right',
    },
    surahTransliteration: {
      fontFamily: fonts.uiBold,
      fontSize: 19,
      color: colors.textPrimary,
    },
    positionLine: {
      fontFamily: fonts.ui,
      fontSize: 14,
      color: colors.textSecondary,
    },
    meterContainer: {
      gap: 6,
    },
    meterHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    meterLabel: {
      fontFamily: fonts.uiSemiBold,
      fontSize: 13,
      color: colors.textSecondary,
    },
    meterValue: {
      fontFamily: fonts.uiBold,
      fontSize: 13,
      color: colors.primary,
    },
    lastUpdatedRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    lastUpdated: {
      fontFamily: fonts.ui,
      fontSize: 13,
      color: colors.textSecondary,
    },
    stepperContainer: {
      padding: 12,
      backgroundColor: colors.background,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 8,
    },
    stepperLabel: {
      fontFamily: fonts.uiSemiBold,
      fontSize: 13,
      color: colors.textSecondary,
    },
    stepperRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
    },
    stepButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepDisplay: {
      minWidth: 38,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepDisplayText: {
      fontFamily: fonts.uiBold,
      fontSize: 17,
      color: colors.primary,
    },
    presetGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      marginLeft: 'auto',
    },
    presetChip: {
      minWidth: 40,
      minHeight: 40,
      paddingHorizontal: 8,
      borderRadius: 999,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    presetChipActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    presetChipText: {
      fontFamily: fonts.uiBold,
      fontSize: 13,
      color: colors.textSecondary,
    },
    presetChipTextActive: {
      color: colors.accentText,
    },
    readButton: {
      minHeight: 52,
      flexDirection: 'row',
      gap: 8,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: colors.primary,
      borderRadius: 16,
      paddingVertical: 12,
      paddingHorizontal: 14,
      backgroundColor: colors.primarySoft,
    },
    readButtonLabel: {
      fontFamily: fonts.uiBold,
      fontSize: 15,
      color: colors.onPrimarySoft,
    },
    completedSection: {
      gap: 10,
      alignItems: 'center',
      paddingVertical: 8,
    },
    completedIcon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.goldSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    completedTitle: {
      fontFamily: fonts.uiBold,
      fontSize: 17,
      lineHeight: 25,
      color: colors.textPrimary,
      textAlign: 'center',
    },
    completedCount: {
      fontFamily: fonts.ui,
      fontSize: 14,
      color: colors.textSecondary,
    },
    resetButton: {
      minHeight: 50,
      alignSelf: 'stretch',
      flexDirection: 'row',
      gap: 8,
      borderWidth: 1,
      borderColor: colors.destructive,
      borderRadius: 16,
      paddingVertical: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    resetButtonLabel: {
      fontFamily: fonts.uiBold,
      fontSize: 15,
      color: colors.destructiveText,
    },
    pressed: {
      opacity: 0.82,
      transform: [{ scale: 0.985 }],
    },
  });
}
