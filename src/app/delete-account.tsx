import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { dialog } from '@/components/dialog';
import { Screen } from '@/components/screen';
import { FontSize, Fonts, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { deleteAccount } from '@/services/auth';

const WHAT_GOES = [
  'Your profile, photo and banner',
  'Every prompt you posted, and their images',
  'Your saves, likes, ratings and follows',
];

/**
 * Delete account. Required by both Google Play and the App Store for
 * any app with sign in.
 *
 * Deliberately slow: an explanation, typing the username, then one final
 * confirmation. The work is done by the delete-account Edge Function in the
 * web repo, which removes the files and then the account; every row goes with
 * it through the database cascades.
 */
export default function DeleteAccountScreen() {
  const colors = useTheme();
  const { profile, signOut } = useAuth();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);

  const username = profile?.username ?? '';
  const matches = username.length > 0 && typed.trim().toLowerCase() === username;

  const run = async () => {
    setBusy(true);
    try {
      await deleteAccount();
    } catch (error) {
      setBusy(false);
      dialog.alert('Account not deleted', error instanceof Error ? error.message : 'Try again.');
      return;
    }
    // The server session is gone; this clears the phone (session, cache, draft).
    // Its push token went with the account, so the result does not matter.
    await signOut();
    router.dismissTo('/');
    dialog.alert('Account deleted', 'Your account and everything in it has been removed.');
  };

  const confirm = () =>
    dialog.alert(
      'Delete your account?',
      'This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete forever', style: 'destructive', onPress: run },
      ]
    );

  return (
    <Screen bottom>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={styles.back}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={[styles.title, { color: colors.foreground }]}>Delete your account</Text>
          <Text style={[styles.body, { color: colors.mutedForeground }]}>
            This permanently removes your account. It cannot be undone, and nothing can be recovered.
          </Text>

          <View style={[styles.list, { borderColor: colors.border }]}>
            {WHAT_GOES.map((item) => (
              <View key={item} style={styles.listRow}>
                <Ionicons name="close-circle-outline" size={18} color={colors.destructive} />
                <Text style={[styles.body, styles.flex, { color: colors.foreground }]}>{item}</Text>
              </View>
            ))}
          </View>

          <Text style={[styles.label, { color: colors.foreground }]}>
            Type <Text style={styles.strong}>{username}</Text> to confirm
          </Text>
          <TextInput
            value={typed}
            onChangeText={setTyped}
            placeholder={username}
            placeholderTextColor={colors.mutedForeground}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
            style={[styles.input, { backgroundColor: colors.secondary, color: colors.foreground }]}
            accessibilityLabel={`Type ${username} to confirm`}
          />

          <Pressable
            onPress={confirm}
            disabled={!matches || busy}
            style={[
              styles.danger,
              { backgroundColor: colors.destructive, opacity: !matches || busy ? 0.4 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityState={{ disabled: !matches || busy, busy }}>
            <Text style={styles.dangerLabel}>{busy ? 'Deleting…' : 'Delete my account'}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Spacing.xs,
    paddingVertical: Spacing.xs,
  },
  back: {
    width: TouchTarget,
    height: TouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: Spacing.base,
    gap: Spacing.base,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.xxl,
    letterSpacing: -0.5,
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
    lineHeight: 21,
  },
  list: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  label: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
    marginTop: Spacing.sm,
  },
  strong: {
    fontFamily: Fonts.sansSemibold,
  },
  input: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
    minHeight: TouchTarget,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.base,
  },
  danger: {
    minHeight: TouchTarget,
    borderRadius: Radius.base,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.sm,
  },
  dangerLabel: {
    color: '#fff',
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.base,
  },
});
