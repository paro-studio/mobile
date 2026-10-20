import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dialog } from '@/components/dialog';
import { FloatingBack } from '@/components/floating-back';
import { ProfileView } from '@/components/profile-view';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useBlock } from '@/hooks/use-blocks';
import { useTheme } from '@/hooks/use-theme';

/** A creator's public profile. Anyone can open it, signed in or not. */
export default function ProfileScreen() {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();

  // Outside the tabs, so the last row needs its own room above the phone's
  // navigation bar.
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingBottom: insets.bottom }}>
      <ProfileView userId={id} />
      <FloatingBack />
      {user?.id !== id && <MoreMenu userId={id} />}
    </View>
  );
}

/**
 * Report and Block, on anyone's profile but your own. Both need an account,
 * so signed out they open the sign in sheet. Blocking asks first, since it
 * also unfollows; the other person is never told.
 */
function MoreMenu({ userId }: { userId: string }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { blocked, setBlocked } = useBlock(userId);

  const signIn = (reason: 'report' | 'block') => router.push({ pathname: '/sign-in', params: { reason } });

  const confirmBlock = () =>
    dialog.alert(
      'Block this account?',
      'You will stop seeing their prompts in your feed and search, and you will unfollow them. They are not told.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Block', style: 'destructive', onPress: () => setBlocked(true) },
      ]
    );

  const open = () =>
    dialog.menu(undefined, [
      {
        text: 'Report account',
        icon: 'flag-outline',
        destructive: true,
        onPress: () =>
          user
            ? router.push({ pathname: '/report/[id]', params: { id: userId, type: 'user' } })
            : signIn('report'),
      },
      blocked
        ? { text: 'Unblock account', icon: 'lock-open-outline', onPress: () => setBlocked(false) }
        : {
            text: 'Block account',
            icon: 'ban-outline',
            destructive: true,
            onPress: () => (user ? confirmBlock() : signIn('block')),
          },
    ]);

  return (
    <Pressable
      onPress={open}
      style={[styles.more, { top: insets.top + Spacing.sm }]}
      accessibilityRole="button"
      accessibilityLabel="More options">
      <Ionicons name="ellipsis-horizontal" size={22} color="#fff" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The same dark round button as the back button opposite it.
  more: {
    position: 'absolute',
    right: Spacing.base,
    width: TouchTarget,
    height: TouchTarget,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
