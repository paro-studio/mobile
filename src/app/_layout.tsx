import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from '@expo-google-fonts/inter';
import {
  PlayfairDisplay_400Regular,
  PlayfairDisplay_500Medium,
} from '@expo-google-fonts/playfair-display';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useFonts } from 'expo-font';
import { Stack, ThemeProvider, DarkTheme, DefaultTheme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Colors } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/hooks/use-auth';
import { useThemeName } from '@/hooks/use-theme';
import { loadAppearance } from '@/lib/appearance';
import { persistOptions, queryClient } from '@/lib/query-client';
import { startSessionRefresh } from '@/lib/supabase';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const themeName = useThemeName();
  const colors = Colors[themeName];

  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    PlayfairDisplay_400Regular,
    PlayfairDisplay_500Medium,
  });

  useEffect(() => startSessionRefresh(), []);

  // The saved Light or Dark choice, applied before the splash comes down.
  const [appearanceLoaded, setAppearanceLoaded] = useState(false);
  useEffect(() => {
    loadAppearance().finally(() => setAppearanceLoaded(true));
  }, []);

  const navigationTheme = {
    ...(themeName === 'dark' ? DarkTheme : DefaultTheme),
    colors: {
      ...(themeName === 'dark' ? DarkTheme : DefaultTheme).colors,
      background: colors.background,
      card: colors.background,
      text: colors.foreground,
      border: colors.border,
      primary: colors.primary,
    },
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
        <AuthProvider>
          <ThemeProvider value={navigationTheme}>
            <RootNavigator assetsReady={fontsLoaded && appearanceLoaded} />
            {/* 'auto' follows the app's scheme, including the Settings override. */}
            <StatusBar style="auto" />
          </ThemeProvider>
        </AuthProvider>
      </PersistQueryClientProvider>
    </GestureHandlerRootView>
  );
}

/**
 * A new account picks a username before anything else, as on web. While one is
 * missing only that screen exists, so there is no way around it; once it is
 * saved the guard flips and the router moves on to the tabs by itself.
 *
 * The splash stays up until the fonts, the saved appearance and the stored
 * session are all in,
 * so a signed in user never sees a signed out screen flash past.
 *
 * The navigator is rendered from the first frame, underneath the splash.
 * Rendering nothing until then made Expo Router try to update a navigator that
 * did not exist yet, which React reports as an error on every launch.
 */
function RootNavigator({ assetsReady }: { assetsReady: boolean }) {
  const { sessionLoading, needsUsername } = useAuth();
  const ready = assetsReady && !sessionLoading;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!needsUsername}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="prompt/[id]" />
        <Stack.Screen name="profile/[id]" />
        <Stack.Screen name="edit-prompt/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="edit-profile" options={{ presentation: 'modal' }} />
        <Stack.Screen name="settings" />
        <Stack.Screen name="delete-account" />
        <Stack.Screen
          name="report/[id]"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: [0.75, 1],
            sheetGrabberVisible: true,
            sheetCornerRadius: 16,
          }}
        />
        <Stack.Screen
          name="viewer"
          options={{ presentation: 'transparentModal', animation: 'fade', gestureEnabled: false }}
        />
        <Stack.Screen
          name="sign-in"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: 'fitToContents',
            sheetGrabberVisible: true,
            sheetCornerRadius: 16,
          }}
        />
      </Stack.Protected>
      <Stack.Protected guard={needsUsername}>
        <Stack.Screen name="username" options={{ gestureEnabled: false }} />
      </Stack.Protected>
    </Stack>
  );
}
