import { Image } from 'expo-image';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { GoogleSignInButton } from '@/components/google-sign-in';
import { IconButton } from '@/components/icon-button';
import { ProfileView } from '@/components/profile-view';
import { Screen } from '@/components/screen';
import { FontSize, Fonts, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { GUIDELINES_URL, PRIVACY_URL, TERMS_URL } from '@/lib/terms';

/**
 * The You tab. Signed out it is the sign in screen, signed in it is the user's
 * own profile.
 */
export default function YouScreen() {
  const { user } = useAuth();
  return <Screen>{user ? <SignedIn userId={user.id} /> : <SignedOut />}</Screen>;
}

function SignedOut() {
  const colors = useTheme();

  const link = (label: string, url: string) => (
    <Text
      style={[styles.link, { color: colors.foreground }]}
      onPress={() => WebBrowser.openBrowserAsync(url)}
      accessibilityRole="link">
      {label}
    </Text>
  );

  return (
    <View style={styles.centre}>
      <Image source={require('@/assets/images/logo.webp')} style={styles.logo} contentFit="contain" />
      <Text style={[styles.title, { color: colors.foreground }]}>Join Paro</Text>
      <Text style={[styles.body, { color: colors.mutedForeground }]}>
        Sign in to copy prompts, save the ones you love, and follow the creators behind them.
      </Text>
      <View style={styles.action}>
        <GoogleSignInButton />
      </View>
      <Text style={[styles.small, { color: colors.mutedForeground }]}>
        By continuing you agree to the {link('terms of use', TERMS_URL)} and{' '}
        {link('community guidelines', GUIDELINES_URL)}. See the {link('privacy policy', PRIVACY_URL)}.
      </Text>
    </View>
  );
}

/**
 * Your own profile, exactly as others see it, with Edit profile and Settings
 * where Follow would be. Sign out lives in Settings.
 */
function SignedIn({ userId }: { userId: string }) {
  return (
    <ProfileView
      userId={userId}
      ownAction={
        <View style={styles.ownActions}>
          <View style={styles.flex}>
            <Button label="Edit profile" variant="outline" onPress={() => router.push('/edit-profile')} />
          </View>
          <IconButton icon="settings-outline" label="Settings" onPress={() => router.push('/settings')} />
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  ownActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  centre: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
  },
  logo: {
    width: 72,
    height: 72,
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
    lineHeight: 21,
    textAlign: 'center',
  },
  action: {
    alignSelf: 'stretch',
    marginTop: Spacing.base,
  },
  small: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  link: {
    textDecorationLine: 'underline',
  },
});
