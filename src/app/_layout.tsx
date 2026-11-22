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
import {
  router,
  Stack,
  ThemeProvider,
  DarkTheme,
  DefaultTheme,
  usePathname,
  type ErrorBoundaryProps,
  type Href,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Appearance, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';

import { DialogHost } from '@/components/dialog';
import { Message } from '@/components/message';
import { OfflineBanner } from '@/components/offline-banner';
import { Welcome } from '@/components/welcome';
import { Colors } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/hooks/use-auth';
import { useBlockSync } from '@/hooks/use-blocks';
import { useThemeName } from '@/hooks/use-theme';
import { loadAppearance } from '@/lib/appearance';
import { watchNetwork } from '@/lib/network';
import { startNotifications, useNotificationTaps } from '@/lib/notifications';
import { isWelcomeClosed } from '@/lib/welcome';
import { persistOptions, queryClient } from '@/lib/query-client';
import { Sentry, startSentry } from '@/lib/sentry';
import { startSessionRefresh } from '@/lib/supabase';

SplashScreen.preventAutoHideAsync();
// Before any query runs, so React Query knows when the phone is offline.
watchNetwork();
// How a notification behaves while the app is open, and its Android channel.
startNotifications();
// First thing, so a crash during startup is reported too (release builds only).
startSentry();

/**
 * Shown instead of a blank screen if anything crashes while drawing, with a
 * way back in. Rendered outside the app's providers, so it only uses plain
 * components. Like web's AppErrorBoundary (web #129).
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  // A crash during startup would otherwise stay hidden behind the splash.
  useEffect(() => {
    SplashScreen.hideAsync();
    if (__DEV__) console.error('Screen crashed', error);
    Sentry.captureException(error);
  }, [error]);

  return (
    <View style={{ flex: 1, justifyContent: 'center', backgroundColor: Colors[Appearance.getColorScheme() === 'dark' ? 'dark' : 'light'].background }}>
      <Message
        icon="warning-outline"
        title="Something went wrong"
        body="This screen hit a problem. Try again, and if it keeps happening, restart the app."
        action={{ label: 'Try again', onPress: retry }}
      />
    </View>
  );
}

function RootLayout() {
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

  // The saved Light or Dark choice, applied before the splash comes down, and
  // whether this phone has been past the welcome screen, so the feed never
  // shows for a moment before it. Undefined until both are read.
  const [welcomeClosed, setWelcomeClosed] = useState<boolean>();
  useEffect(() => {
    Promise.all([isWelcomeClosed(), loadAppearance().catch(() => undefined)]).then(([closed]) =>
      setWelcomeClosed(closed)
    );
  }, []);
  const appearanceLoaded = welcomeClosed !== undefined;

  // Nothing is drawn until Paro's fonts are in. On Android, text measured in
  // the fallback font keeps that size when Inter arrives, which cut labels
  // short ("photoshoo", "Newes") inside boxes sized for the wrong font. The
  // splash covers this moment, and the fonts load in a fraction of a second.
  if (!fontsLoaded) return null;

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
            <RootNavigator assetsReady={appearanceLoaded} />
            {welcomeClosed !== undefined && <Welcome closed={welcomeClosed} />}
            <OfflineBanner />
            {/* Last, so a popup covers everything, the welcome screen included. */}
            <DialogHost />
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
 * Picking it would lose the page the person signed in from, since the guard
 * drops every other screen. So the last prompt or profile open before is
 * remembered and reopened once the username is saved: someone who tapped
 * Copy on a shared prompt is back on that prompt.
 *
 * The splash stays up until the fonts, the saved appearance and the stored
 * session are all in, so a signed in user never sees a signed out screen
 * flash past. The fonts gate the whole tree (see RootLayout); the rest only
 * hold the splash.
 */
function RootNavigator({ assetsReady }: { assetsReady: boolean }) {
  const { sessionLoading, needsUsername } = useAuth();
  const ready = assetsReady && !sessionLoading;
  useBlockSync();
  useNotificationTaps();
  // "Remove animations" on the phone: screens appear instead of sliding in.
  const reduceMotion = useReducedMotion();

  const pathname = usePathname();
  const returnTo = useRef<string | null>(null);
  const neededUsername = useRef(needsUsername);
  useEffect(() => {
    if (needsUsername) return;
    if (/^\/(prompt|profile)\/[^/]+$/.test(pathname)) returnTo.current = pathname;
    // Back on a tab: there is nothing to return to.
    else if (!/^\/(sign-in|auth|username)/.test(pathname)) returnTo.current = null;
  }, [pathname, needsUsername]);
  useEffect(() => {
    const finished = neededUsername.current && !needsUsername;
    neededUsername.current = needsUsername;
    if (!finished || !returnTo.current) return;
    const target = returnTo.current as Href;
    returnTo.current = null;
    // After the guard has put the tabs back underneath.
    const timer = setTimeout(() => router.push(target), 0);
    return () => clearTimeout(timer);
  }, [needsUsername]);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  return (
    <Stack screenOptions={{ headerShown: false, animation: reduceMotion ? 'none' : 'default' }}>
      <Stack.Protected guard={!needsUsername}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="prompt/[id]" />
        <Stack.Screen name="profile/[id]" />
        <Stack.Screen name="follows/[id]" />
        <Stack.Screen name="edit-prompt/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="edit-profile" options={{ presentation: 'modal' }} />
        <Stack.Screen name="settings" />
        <Stack.Screen name="blocked" />
        <Stack.Screen name="activity" />
        <Stack.Screen name="delete-account" />
        <Stack.Screen
          name="prompt-actions/[id]"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: 'fitToContents',
            sheetGrabberVisible: true,
            sheetCornerRadius: 16,
          }}
        />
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
          options={{
            presentation: 'transparentModal',
            animation: reduceMotion ? 'none' : 'fade',
            gestureEnabled: false,
          }}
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

// Sentry.wrap catches errors the crash screen cannot, such as ones outside
// the React tree, and records which screen was open.
export default Sentry.wrap(RootLayout);
