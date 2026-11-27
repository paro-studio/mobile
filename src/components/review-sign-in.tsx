import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { dialog } from '@/components/dialog';
import { FontSize, Fonts, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';

/**
 * Email and password sign in for Google Play's reviewers. Their test phones
 * cannot pass Google's "verify it's you", so they get their own account. It
 * appears only after tapping the logo on the You tab five times, which is in
 * the review instructions in Play Console. The database refuses any other
 * email account, so finding this form gets nobody else anywhere.
 */
export function ReviewSignIn() {
  const colors = useTheme();
  const { signInWithPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await signInWithPassword(email, password);
    } catch (error) {
      dialog.alert('Sign in failed', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const input = [styles.input, { backgroundColor: colors.secondary, color: colors.foreground }];

  return (
    <View style={[styles.box, { borderColor: colors.border }]}>
      <Text style={[styles.title, { color: colors.foreground }]}>Reviewer sign in</Text>
      <TextInput
        value={email}
        onChangeText={setEmail}
        placeholder="Email"
        placeholderTextColor={colors.mutedForeground}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        textContentType="username"
        autoComplete="email"
        editable={!busy}
        style={input}
        accessibilityLabel="Reviewer email"
      />
      <TextInput
        value={password}
        onChangeText={setPassword}
        placeholder="Password"
        placeholderTextColor={colors.mutedForeground}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="password"
        autoComplete="current-password"
        editable={!busy}
        onSubmitEditing={submit}
        returnKeyType="go"
        style={input}
        accessibilityLabel="Reviewer password"
      />
      <Button label="Sign in" onPress={submit} loading={busy} disabled={!email.trim() || !password} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignSelf: 'stretch',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
    padding: Spacing.base,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.base,
  },
  title: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.sm,
  },
  input: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    minHeight: 44,
    borderRadius: Radius.sm,
  },
});
