import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GoogleSignInButton } from '@/components/google-sign-in';
import { FontSize, Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { GUIDELINES_URL, PRIVACY_URL, TERMS_URL } from '@/lib/terms';

/** What the user was trying to do, so the sheet can name the benefit. */
const REASONS: Record<string, string> = {
  copy: 'Sign in to copy this prompt.',
  like: 'Sign in to like prompts.',
  save: 'Sign in to save prompts to your library.',
  follow: 'Sign in to follow creators.',
  rate: 'Sign in to rate prompts.',
  post: 'Sign in to post your prompts, or to apply as a creator.',
  report: 'Sign in to send a report.',
  block: 'Sign in to block accounts.',
};

/**
 * The sign in sheet, opened over any screen when an action needs an account,
 * like web's sign in dialog. Never a wall: it can be swiped away.
 *
 * After signing in the sheet closes and the user is back where they were, and
 * taps again, same as web. Resuming the action automatically is tempting, but
 * a new account first has to pick a username, so there is no single place to
 * resume to.
 *
 * Open with router.push({ pathname: '/sign-in', params: { reason: 'copy' } }).
 */
export default function SignInSheet() {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { reason } = useLocalSearchParams<{ reason?: string }>();

  return (
    <View
      style={[
        styles.sheet,
        { backgroundColor: colors.background, paddingBottom: insets.bottom + Spacing.lg },
      ]}>
      <Text style={[styles.title, { color: colors.foreground }]}>Welcome to Paro</Text>
      <Text style={[styles.body, { color: colors.mutedForeground }]}>
        {(reason && REASONS[reason]) || 'Sign in to your account.'}
      </Text>
      <View style={styles.action}>
        <GoogleSignInButton onSignedIn={() => router.canGoBack() && router.back()} />
      </View>
      <Text style={[styles.small, { color: colors.mutedForeground }]}>
        By continuing you agree to the{' '}
        <Text
          style={[styles.link, { color: colors.foreground }]}
          onPress={() => WebBrowser.openBrowserAsync(TERMS_URL)}
          accessibilityRole="link">
          terms of use
        </Text>{' '}
        and{' '}
        <Text
          style={[styles.link, { color: colors.foreground }]}
          onPress={() => WebBrowser.openBrowserAsync(GUIDELINES_URL)}
          accessibilityRole="link">
          community guidelines
        </Text>
        . See the{' '}
        <Text
          style={[styles.link, { color: colors.foreground }]}
          onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)}
          accessibilityRole="link">
          privacy policy
        </Text>
        .
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    gap: Spacing.sm,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.xl,
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
    textAlign: 'center',
  },
  action: {
    marginTop: Spacing.base,
  },
  small: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  link: {
    textDecorationLine: 'underline',
  },
});
