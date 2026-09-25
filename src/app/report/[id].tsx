import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { FontSize, Fonts, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { REPORT_REASONS, reportPrompt, type ReportReason } from '@/services/prompts';

const DETAILS_MAX = 500;

/**
 * Report a prompt: the five reasons the database accepts,
 * optional details, one report per user per prompt. Reports are write only,
 * nobody can read them back from the app. Opened signed in only; the prompt
 * page sends signed out users to sign in first.
 */
export default function ReportSheet() {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');

  const send = useMutation({
    mutationFn: () => reportPrompt(user!.id, id, reason!, details),
    onSuccess: (result) => {
      router.back();
      Alert.alert(
        result === 'already' ? 'Already reported' : 'Thanks for reporting',
        result === 'already'
          ? "You've already reported this prompt. We'll look at it."
          : "We'll review this prompt against the community guidelines."
      );
    },
    onError: () => Alert.alert('Could not send report', 'Something went wrong. Please try again.'),
  });

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.sheet, { paddingBottom: insets.bottom + Spacing.lg }]}
      keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: colors.foreground }]}>Report this prompt</Text>
      <Text style={[styles.body, { color: colors.mutedForeground }]}>What is wrong with it?</Text>

      <View accessibilityRole="radiogroup" style={styles.reasons}>
        {REPORT_REASONS.map((option) => {
          const active = reason === option.value;
          return (
            <Pressable
              key={option.value}
              onPress={() => setReason(option.value)}
              style={[
                styles.reason,
                { borderColor: active ? colors.foreground : colors.border },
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
