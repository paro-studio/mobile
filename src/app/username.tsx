import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { FontSize, Fonts, Radius, Spacing } from '@/constants/theme';
import { profileQueryKey, useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { completeProfile, USERNAME_PATTERN, UsernameTakenError } from '@/services/auth';

/** Web's form limit. The database allows 100, this keeps names short on cards. */
const NAME_LIMIT = 50;

function usernameProblem(value: string): string | null {
  if (!value) return 'Username is required';
  if (value.length < 3) return 'Username must be at least 3 characters';
  if (!USERNAME_PATTERN.test(value)) return 'Only lowercase letters, numbers, and underscores allowed';
  return null;
}

/**
 * First sign in: pick a username. Same rules and wording as web's
 * CompleteProfile. Saving it flips the guard in the root layout, which moves on
 * to the tabs by itself, so this screen never navigates.
 */
export default function UsernameScreen() {
  const colors = useTheme();
  const queryClient = useQueryClient();
  const { user, profile, signOut } = useAuth();

  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState(profile?.fullName?.slice(0, NAME_LIMIT) ?? '');
  const [touched, setTouched] = useState(false);

  const save = useMutation({
    // Try now even if the phone looks offline, and fail with a message,
    // rather than wait silently behind a spinner for a connection.
    networkMode: 'always',
    mutationFn: () => completeProfile(user!.id, { username, fullName }),
    onSuccess: (saved) => queryClient.setQueryData(profileQueryKey(user!.id), saved),
  });

  const problem = usernameProblem(username);
  const nameInput = useRef<TextInput>(null);

  const submit = () => {
    setTouched(true);
    if (!problem) save.mutate();
  };
  const shownError =
    (touched && problem) ||
    (save.error instanceof UsernameTakenError
      ? save.error.message
      : save.error
        ? 'Could not save your profile. Try again.'
        : null);

  return (
    <Screen bottom>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {profile?.avatarUrl && (
            <Image
              source={{ uri: profile.avatarUrl }}
              style={[styles.avatar, { borderColor: colors.border }]}
            />
          )}

          <View style={styles.intro}>
            <Text style={[styles.title, { color: colors.foreground }]}>Complete your profile</Text>
            <Text style={[styles.caption, { color: colors.mutedForeground }]}>
              Choose a unique username to continue
            </Text>
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.foreground }]}>
              Username <Text style={{ color: colors.destructive }}>*</Text>
            </Text>
            <TextInput
              value={username}
              onChangeText={(text) => {
                setUsername(text.toLowerCase().trim());
                save.reset();
              }}
              onBlur={() => setTouched(true)}
              placeholder="your_username"
              placeholderTextColor={colors.mutedForeground}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username-new"
              autoFocus
              maxLength={30}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => nameInput.current?.focus()}
              editable={!save.isPending}
              style={[
                styles.input,
                { backgroundColor: colors.secondary, color: colors.foreground },
                shownError ? { borderColor: colors.destructive, borderWidth: 1.5 } : null,
              ]}
            />
            {shownError ? (
              <Text style={[styles.hint, { color: colors.destructive }]}>{shownError}</Text>
            ) : null}
            <Text style={[styles.hint, { color: colors.mutedForeground }]}>
              Lowercase letters, numbers, and underscores only. 3 to 30 characters.
            </Text>
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.foreground }]}>
              Display name{' '}
              <Text style={[styles.hint, { color: colors.mutedForeground }]}>(optional)</Text>
            </Text>
            <TextInput
              ref={nameInput}
              value={fullName}
              onChangeText={setFullName}
              returnKeyType="done"
              onSubmitEditing={submit}
              placeholder="Your Name"
              placeholderTextColor={colors.mutedForeground}
              autoComplete="name"
              maxLength={NAME_LIMIT}
              editable={!save.isPending}
              style={[styles.input, { backgroundColor: colors.secondary, color: colors.foreground }]}
            />
            <Text style={[styles.hint, { color: colors.mutedForeground }]}>
              How your name appears on your profile
            </Text>
          </View>

          <Button
            label="Continue"
            onPress={submit}
            loading={save.isPending}
            disabled={!!problem}
          />

          <Pressable onPress={signOut} hitSlop={12} accessibilityRole="button" style={styles.signOut}>
            <Text style={[styles.caption, { color: colors.mutedForeground }]}>
              Not you? Sign out
            </Text>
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
  content: {
    padding: Spacing.lg,
    paddingTop: Spacing.xxl,
    gap: Spacing.lg,
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: Radius.pill,
    borderWidth: 2,
    alignSelf: 'center',
  },
  intro: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.xl,
    letterSpacing: -0.4,
  },
  caption: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
    textAlign: 'center',
  },
  field: {
    gap: 6,
  },
  label: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.sm,
  },
  input: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
    minHeight: 44,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.base,
  },
  hint: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
  },
  signOut: {
    alignSelf: 'center',
  },
});
