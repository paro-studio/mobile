import Ionicons from '@expo/vector-icons/Ionicons';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { dialog } from '@/components/dialog';
import { FontSize, Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { CREATOR_FORM_URL } from '@/lib/creators';

/**
 * What the Create tab shows anyone who is not a creator yet: what being one
 * means, and the way to apply. The form opens in the browser, not inside the
 * app, so a Google sign in there works as usual for the image uploads.
 */
export function BecomeCreator() {
  const colors = useTheme();

  const apply = () =>
    Linking.openURL(CREATOR_FORM_URL).catch(() =>
      dialog.alert('Could not open the form', 'Check your connection and try again.')
    );

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Ionicons name="sparkles-outline" size={36} color={colors.goldInk} />
      <Text style={[styles.title, { color: colors.foreground }]} accessibilityRole="header">
        Become a Paro creator
      </Text>
      <Text style={[styles.lead, { color: colors.foreground }]}>
        Your prompts could be the next thing everyone recreates.
      </Text>
      <Text style={[styles.body, { color: colors.mutedForeground }]}>
        Paro is a hand-picked gallery where every prompt is worth discovering and recreating.
      </Text>
      <Text style={[styles.body, { color: colors.mutedForeground }]}>
        As a creator, you&apos;ll have your own profile, build a following, and see who likes and rates your work,
        and how often it&apos;s copied.
      </Text>

      <View style={styles.action}>
        <Button label="Apply to create" icon="open-outline" onPress={apply} />
      </View>
      <Text style={[styles.small, { color: colors.mutedForeground }]}>
        We&apos;ll review your application and contact you by email.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xxl,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.xl,
    textAlign: 'center',
    marginTop: Spacing.xs,
  },
  lead: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.base,
    lineHeight: 22,
    textAlign: 'center',
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
    lineHeight: 22,
    textAlign: 'center',
  },
  action: {
    alignSelf: 'stretch',
    marginTop: Spacing.base,
  },
  small: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
    textAlign: 'center',
  },
});
