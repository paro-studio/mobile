import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation } from '@tanstack/react-query';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dialog } from '@/components/dialog';
import { Button } from '@/components/button';
import { FontSize, Fonts, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { reportUser, USER_REPORT_REASONS, type UserReportReason } from '@/services/blocks';
import { REPORT_REASONS, reportPrompt, type ReportReason } from '@/services/prompts';

const DETAILS_MAX = 500;

/**
 * Report a prompt, or with `type=user` a person: the reasons the database
 * accepts for each, optional details, one report per user per prompt or
 * person. Reports are write only, nobody can read them back from the app.
 * Opened signed in only; the page it is opened from sends signed out users to
 * sign in first.
 */
export default function ReportSheet() {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { id, type } = useLocalSearchParams<{ id: string; type?: 'user' }>();
  const aboutUser = type === 'user';
  const what = aboutUser ? 'account' : 'prompt';
  const reasons: readonly { value: string; label: string; description: string }[] = aboutUser
    ? USER_REPORT_REASONS
    : REPORT_REASONS;

  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState('');

  const send = useMutation({
    // Try now even if the phone looks offline, and fail with a message,
    // rather than wait silently behind a spinner for a connection.
    networkMode: 'always',
    mutationFn: () =>
      aboutUser
        ? reportUser(user!.id, id, reason as UserReportReason, details)
        : reportPrompt(user!.id, id, reason as ReportReason, details),
    onSuccess: (result) => {
      router.back();
      dialog.alert(
        result === 'already' ? 'Already reported' : 'Thanks for reporting',
        result === 'already'
          ? `You've already reported this ${what}. We'll look at it.`
          : `We'll review this ${what} against the community guidelines.`
      );
    },
    onError: () => dialog.alert('Could not send report', 'Something went wrong. Please try again.'),
  });

  // A link from outside the app can open this sheet without an account.
  if (!user) return <Redirect href={{ pathname: '/sign-in', params: { reason: 'report' } }} />;

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.sheet, { paddingBottom: insets.bottom + Spacing.lg }]}
      keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: colors.foreground }]}>Report this {what}</Text>
      <Text style={[styles.body, { color: colors.mutedForeground }]}>
        {aboutUser ? 'What is wrong?' : 'What is wrong with it?'}
      </Text>

      <View accessibilityRole="radiogroup" style={styles.reasons}>
        {reasons.map((option) => {
          const active = reason === option.value;
          return (
            <Pressable
              key={option.value}
              onPress={() => setReason(option.value)}
              style={[
                styles.reason,
                { borderColor: active ? colors.foreground : colors.input },
              ]}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}>
              <Ionicons
                name={active ? 'radio-button-on' : 'radio-button-off'}
                size={20}
                color={active ? colors.foreground : colors.mutedForeground}
              />
              <View style={styles.reasonText}>
                <Text style={[styles.reasonLabel, { color: colors.foreground }]}>{option.label}</Text>
                <Text style={[styles.small, { color: colors.mutedForeground }]}>{option.description}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      {reason && (
        <View style={styles.details}>
          <TextInput
            value={details}
            onChangeText={setDetails}
            placeholder="Anything else we should know? (optional)"
            placeholderTextColor={colors.mutedForeground}
            multiline
            maxLength={DETAILS_MAX}
            textAlignVertical="top"
            style={[styles.input, { backgroundColor: colors.secondary, color: colors.foreground }]}
          />
          <Text style={[styles.small, { color: colors.mutedForeground }]}>
            {details.length}/{DETAILS_MAX}
          </Text>
        </View>
      )}

      <Button label="Send report" onPress={() => send.mutate()} disabled={!reason} loading={send.isPending} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sheet: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.xl,
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
  },
  reasons: {
    gap: Spacing.sm,
  },
  reason: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.base,
  },
  reasonText: {
    flex: 1,
    gap: 2,
  },
  reasonLabel: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.base,
  },
  small: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
  },
  details: {
    gap: Spacing.xs,
  },
  input: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
    minHeight: 96,
    padding: Spacing.md,
    borderRadius: Radius.base,
  },
});
