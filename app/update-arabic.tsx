import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import SurahSearchModal from '../components/SurahSearchModal';
import { getSurahByNumber } from '../data/quran-metadata';
import { Ionicons } from '@expo/vector-icons';
import { PrimaryButton } from '../components/ui';
import { fonts } from '../theme/fonts';
import type { ThemeColors } from '../theme/colors';
import { useTheme } from '../theme/theme-context';
import {
  formatDateKey,
  isPositionAdvance,
  recordReadingDay,
  setArabicProgress,
} from '../domain/progress-logic';
import {
  getArabicProgress,
  getReadingDays,
  setArabicProgress as persistArabicProgress,
  setReadingDays as persistReadingDays,
} from '../services/progress-storage';
import { appendHistoryEntry } from '../services/history-storage';
import type { ArabicProgress } from '../types/progress';
import { createHistoryEntry } from '../types/history';

export default function UpdateArabicScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [progress, setProgress] = useState<ArabicProgress | null>(null);
  const [surahNumber, setSurahNumber] = useState(1);
  const [ruku, setRuku] = useState(1);
  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const stored = await getArabicProgress();
      if (active) {
        setProgress(stored);
        setSurahNumber(stored.surah);
        setRuku(stored.ruku);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const totalRuku = useMemo(() => getSurahByNumber(surahNumber).totalRuku, [surahNumber]);
  const selectedSurah = useMemo(() => getSurahByNumber(surahNumber), [surahNumber]);

  const handleSurahChange = useCallback((number: number) => {
    setSurahNumber(number);
    const surahTotal = getSurahByNumber(number).totalRuku;
    setRuku((current) => (current <= surahTotal ? current : surahTotal));
  }, []);

  const handleRukuTextChange = (text: string) => {
    const cleaned = text.replace(/[^0-9]/g, '');
    if (!cleaned) {
      setRuku(1);
      return;
    }
    const num = parseInt(cleaned, 10);
    if (num < 1) {
      setRuku(1);
    } else if (num > totalRuku) {
      setRuku(totalRuku);
    } else {
      setRuku(num);
    }
  };

  const handleSave = useCallback(async () => {
    if (progress === null) {
      return;
    }
    setSaving(true);
    try {
      const next = setArabicProgress(progress, surahNumber, ruku);
      await persistArabicProgress(next);
      const todayKey = formatDateKey(new Date());
      if (isPositionAdvance(progress.surah, progress.ruku, next.surah, next.ruku)) {
        const days = await getReadingDays();
        await persistReadingDays(recordReadingDay(days, 'arabic', todayKey));
      }
      if (next.surah !== progress.surah || next.ruku !== progress.ruku || progress.completed) {
        await appendHistoryEntry(
          createHistoryEntry(
            'arabic',
            progress.surah,
            progress.ruku,
            next.surah,
            next.ruku,
            todayKey,
            new Date().toISOString(),
            { fromCompleted: progress.completed, toCompleted: false },
          ),
        ).catch(() => undefined);
      }
      router.back();
    } catch {
      setSaving(false);
      Alert.alert('Save failed', 'Your progress could not be saved. Please try again.');
    }
  }, [progress, ruku, surahNumber]);

  if (progress === null) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.field}>
        <Text style={styles.label}>Surah</Text>
        <Pressable
          style={({ pressed }) => [styles.surahSelectorButton, pressed && styles.pressed]}
          onPress={() => setModalVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Select surah"
        >
          <View style={styles.surahInfo}>
            <Text style={styles.surahNumberText}>{selectedSurah.number}.</Text>
            <Text style={styles.surahNameText}>{selectedSurah.nameTransliteration}</Text>
          </View>
          <Text style={styles.surahArabicText}>{selectedSurah.nameArabic}</Text>
          <Ionicons name="chevron-down" size={20} color={colors.textSecondary} />
        </Pressable>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Ruku (1 to {totalRuku})</Text>
        <View style={styles.numericContainer}>
          <Pressable
            style={[styles.stepButton, ruku <= 1 && styles.stepButtonDisabled]}
            onPress={() => setRuku((prev) => Math.max(1, prev - 1))}
            disabled={ruku <= 1}
          >
            <Ionicons name="remove" size={22} color={colors.textPrimary} />
          </Pressable>

          <TextInput
            style={styles.numericInput}
            value={ruku.toString()}
            onChangeText={handleRukuTextChange}
            keyboardType="number-pad"
            maxLength={3}
      textAlign="center"
          />

          <Pressable
            style={[styles.stepButton, ruku >= totalRuku && styles.stepButtonDisabled]}
            onPress={() => setRuku((prev) => Math.min(totalRuku, prev + 1))}
            disabled={ruku >= totalRuku}
          >
            <Ionicons name="add" size={22} color={colors.textPrimary} />
          </Pressable>
        </View>
      </View>

      <PrimaryButton
        label={saving ? 'Saving…' : 'Save progress'}
        icon="checkmark-circle-outline"
        onPress={() => void handleSave()}
        disabled={saving}
      />

      <SurahSearchModal
        visible={modalVisible}
        selectedSurahNumber={surahNumber}
        onSelect={handleSurahChange}
        onClose={() => setModalVisible(false)}
      />
    </ScrollView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    pressed: {
      opacity: 0.82,
      transform: [{ scale: 0.99 }],
    },
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      padding: 16,
      gap: 20,
    },
    loadingContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    field: {
      gap: 8,
    },
    label: {
      fontFamily: fonts.uiBold,
      fontSize: 13,
      color: colors.textSecondary,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    surahSelectorButton: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 16,
      paddingVertical: 14,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    surahInfo: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    surahNumberText: {
      fontFamily: fonts.uiBold,
      fontSize: 16,
      color: colors.textPrimary,
    },
    surahNameText: {
      fontFamily: fonts.uiSemiBold,
      fontSize: 16,
      color: colors.textPrimary,
    },
    surahArabicText: {
      fontFamily: fonts.arabicBold,
      fontSize: 18,
      color: colors.textPrimary,
    },
    numericContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    stepButton: {
      width: 48,
      height: 48,
      borderRadius: 20,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepButtonDisabled: {
      opacity: 0.4,
    },
    stepButtonText: {
      fontFamily: fonts.uiBold,
      fontSize: 22,
      color: colors.textPrimary,
    },
    numericInput: {
      flex: 1,
      height: 48,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 20,
      color: colors.textPrimary,
      fontFamily: fonts.uiBold,
      fontSize: 20,
    },
    saveButton: {
      backgroundColor: colors.accent,
      borderRadius: 20,
      paddingVertical: 14,
      alignItems: 'center',
      marginTop: 8,
    },
    saveButtonDisabled: {
      opacity: 0.5,
    },
    saveButtonLabel: {
      color: colors.accentText,
      fontFamily: fonts.uiBold,
      fontSize: 16,
    },
  });
}
