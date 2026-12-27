import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { Amiri_400Regular, Amiri_700Bold } from '@expo-google-fonts/amiri';
import {
  HindSiliguri_400Regular,
  HindSiliguri_500Medium,
  HindSiliguri_600SemiBold,
  HindSiliguri_700Bold,
} from '@expo-google-fonts/hind-siliguri';
import { ensureDailyReminderScheduled } from '../services/notification-service';
import { fonts } from '../theme/fonts';
import { ThemeProvider, useTheme } from '../theme/theme-context';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

function RootNavigator() {
  const { mode, colors } = useTheme();

  return (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerTitleAlign: 'center',
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.primary,
          headerTitleStyle: {
      color: colors.textPrimary,
            fontFamily: fonts.uiBold,
            fontSize: 18,
    },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Quran Reading Tracker' }} />
        <Stack.Screen name="update-arabic" options={{ title: 'Update Arabic' }} />
        <Stack.Screen name="update-bangla" options={{ title: 'Update Bangla' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="history" options={{ title: 'History' }} />
        <Stack.Screen name="read" options={{ title: 'Read Ayat' }} />
        <Stack.Screen name="read-ruku" options={{ title: 'Read Ruku' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontTimeout, setFontTimeout] = useState(false);
  const [fontsLoaded, fontError] = useFonts({
    Amiri_400Regular,
    Amiri_700Bold,
    HindSiliguri_400Regular,
    HindSiliguri_500Medium,
    HindSiliguri_600SemiBold,
    HindSiliguri_700Bold,
  });

  useEffect(() => {
    void ensureDailyReminderScheduled();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void ensureDailyReminderScheduled();
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      void SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    const fallback = setTimeout(() => {
      setFontTimeout(true);
      void SplashScreen.hideAsync().catch(() => undefined);
    }, 3000);
    return () => clearTimeout(fallback);
  }, []);

  if (!fontsLoaded && !fontError && !fontTimeout) {
    return null;
  }

  return (
    <ThemeProvider>
      <RootNavigator />
    </ThemeProvider>
  );
}
