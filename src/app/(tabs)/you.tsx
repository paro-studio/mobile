import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { GoogleSignInButton } from '@/components/google-sign-in';
import { ProfileView } from '@/components/profile-view';
import { Screen } from '@/components/screen';
import { FontSize, Fonts, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';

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

  return (
    <View style={styles.centre}>
      <Image source={require('@/assets/images/logo.webp')} style={styles.logo} contentFit="contain" />
      <Text style={[styles.title, { color: colors.foreground }]}>Join PARO</Text>
      <Text style={[styles.body, { color: colors.mutedForeground }]}>
        Sign in to copy prompts, save the ones you love, and share your own.
      </Text>
      <View style={styles.action}>
        <GoogleSignInButton />
      </View>
    </View>
  );
}

/**
 * Your own profile, exactly as others see it, with Edit profile and Settings
 * where Follow would be. Sign out lives in Settings.
 */
function SignedIn({ userId }: { userId: string }) {
  const colors = useTheme();

  return (
    <ProfileView
      userId={userId}
      ownAction={
        <View style={styles.ownActions}>
          <View style={styles.flex}>
            <Button label="Edit profile" variant="outline" onPress={() => router.push('/edit-profile')} />
          </View>
          <Pressable
            onPress={() => router.push('/settings')}
            style={[styles.gear, { borderColor: colors.border }]}
            accessibilityRole="button"
            accessibilityLabel="Settings">
            <Ionicons name="settings-outline" size={20} color={colors.foreground} />
          </Pressable>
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
  gear: {
    width: TouchTarget,
    height: TouchTarget,
    borderRadius: Radius.base,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
});
