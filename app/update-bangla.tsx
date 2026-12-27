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
  setBanglaProgress,
} from '../domain/progress-logic';
import {
  getBanglaProgress,
  getReadingDays,
  setBanglaProgress as persistBanglaProgress,
  setReadingDays as persistReadingDays,
} from '../services/progress-storage';
import { appendHistoryEntry } from '../services/history-storage';
import type { BanglaProgress } from '../types/progress';
import { createHistoryEntry } from '../types/history';

export default function UpdateBanglaScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [progress, setProgress] = useState<BanglaProgress | null>(null);
  const [surahNumber, setSurahNumber] = useState(1);
  const [ayat, setAyat] = useState(1);
  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const stored = await getBanglaProgress();
      if (active) {
        setProgress(stored);
        setSurahNumber(stored.surah);
        setAyat(stored.ayat);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const totalAyat = useMemo(() => getSurahByNumber(surahNumber).totalAyat, [surahNumber]);
  const selectedSurah = useMemo(() => getSurahByNumber(surahNumber), [surahNumber]);

  const handleSurahChange = useCallback((number: number) => {
    setSurahNumber(number);
    const surahTotal = getSurahByNumber(number).totalAyat;
    setAyat((current) => (current <= surahTotal ? current : surahTotal));
  }, []);

  const handleAyatTextChange = (text: string) => {
    const cleaned = text.replace(/[^0-9]/g, '');
    if (!cleaned) {
      setAyat(1);
      return;
    }
    const num = parseInt(cleaned, 10);
    if (num < 1) {
      setAyat(1);
    } else if (num > totalAyat) {
      setAyat(totalAyat);
    } else {
      setAyat(num);
    }
  };

  const handleSave = useCallback(async () => {
    if (progress === null) {
      return;
    }
    setSaving(true);
    try {
      const next = setBanglaProgress(progress, surahNumber, ayat);
      await persistBanglaProgress(next);
      const todayKey = formatDateKey(new Date());
      if (isPositionAdvance(progress.surah, progress.ayat, next.surah, next.ayat)) {
        const days = await getReadingDays();
        await persistReadingDays(recordReadingDay(days, 'bangla', todayKey));
      }
      if (next.surah !== progress.surah || next.ayat !== progress.ayat || progress.completed) {
        await appendHistoryEntry(
          createHistoryEntry(
            'bangla',
            progress.surah,
            progress.ayat,
            next.surah,
            next.ayat,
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
  }, [ayat, progress, surahNumber]);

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
        <Text style={styles.label}>Ayat (1 to {totalAyat})</Text>
        <View style={styles.numericContainer}>
          <Pressable
            style={[styles.stepButton, ayat <= 1 && styles.stepButtonDisabled]}
            onPress={() => setAyat((prev) => Math.max(1, prev - 1))}
            disabled={ayat <= 1}
          >
            <Ionicons name="remove" size={22} color={colors.textPrimary} />
          </Pressable>

          <TextInput
            style={styles.numericInput}
            value={ayat.toString()}
            onChangeText={handleAyatTextChange}
            keyboardType="number-pad"
            maxLength={3}
      textAlign="center"
          />

          <Pressable
            style={[styles.stepButton, ayat >= totalAyat && styles.stepButtonDisabled]}
            onPress={() => setAyat((prev) => Math.min(totalAyat, prev + 1))}
            disabled={ayat >= totalAyat}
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
