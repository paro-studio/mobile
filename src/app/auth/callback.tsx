import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { dialog } from '@/components/dialog';
import { useTheme } from '@/hooks/use-theme';
import { finishSignIn, isGoogleSignInRunning } from '@/services/auth';

/**
 * Where Google sends the user back to.
 *
 * Usually the in-app browser session catches the link first and finishes the
 * sign in, and this screen only has to step back out of the way. But when the
 * app was restarted by the link (Expo Go on Android does this), nothing else is
 * waiting for the code, so this screen finishes the sign in itself. See
 * finishSignIn in services/auth.ts.
 */
export default function AuthCallback() {
  const colors = useTheme();
  const params = useLocalSearchParams<{ code?: string; error?: string; error_description?: string }>();

  useEffect(() => {
    const leave = () => (router.canGoBack() ? router.back() : router.replace('/you'));

    // A sign in started in this run of the app catches its own code. A link
    // arriving here meanwhile is from an older, abandoned attempt, and
    // exchanging it would use up the current attempt's verifier and break it.
    if ((!params.code && !params.error) || isGoogleSignInRunning()) {
      leave();
      return;
    }

    finishSignIn(params)
      // A fixed message: the link can carry its own error text, and anything
      // can open this screen with a link, so that text is not shown.
      .catch(() => dialog.alert('Sign in failed', 'Please try again.'))
      .finally(leave);
    // Runs once for the link that opened this screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={[styles.centre, { backgroundColor: colors.background }]}>
      <ActivityIndicator color={colors.mutedForeground} />
    </View>
  );
}

const styles = StyleSheet.create({
  centre: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
