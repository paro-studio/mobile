import Ionicons from '@expo/vector-icons/Ionicons';
import * as WebBrowser from 'expo-web-browser';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { FontSize, Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { GUIDELINES_URL, TERMS_URL } from '@/lib/terms';

/** The rules that matter most when posting. The full set is on the website. */
const RULES = [
  'Post only images you made, and prompts you wrote or may share.',
  'Anyone signed in can copy the prompts you post.',
  'A real person in an image must be you, or must have agreed to it.',
  'No nudity, sexual content or graphic violence.',
  'No harassment, hate, spam or other people’s private details.',
];

/**
 * Shown on Create before a first post: the rules in short, links to the full
 * terms and guidelines, and one button to agree. Posts that break the rules
 * can be reported and removed.
 */
export function PostingTerms({ onAgree }: { onAgree: () => void }) {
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
    <ScrollView contentContainerStyle={styles.content}>
      <Ionicons name="shield-checkmark-outline" size={24} color={colors.goldInk} />
      <Text style={[styles.title, { color: colors.foreground }]}>Before you post</Text>
      <Text style={[styles.body, { color: colors.mutedForeground }]}>
        Paro is a public gallery. A few rules keep it good for everyone.
      </Text>

      <View style={styles.rules}>
        {RULES.map((rule) => (
          <View key={rule} style={styles.rule}>
            <Ionicons name="checkmark" size={16} color={colors.goldInk} style={styles.tick} />
            <Text style={[styles.ruleText, { color: colors.foreground }]}>{rule}</Text>
          </View>
        ))}
      </View>

      <Text style={[styles.body, { color: colors.mutedForeground }]}>
        Posts that break the rules can be reported and removed, and the account with them.
      </Text>

      <View style={styles.action}>
        <Button label="I agree" onPress={onAgree} />
      </View>
      <Text style={[styles.small, { color: colors.mutedForeground }]}>
        By tapping I agree you accept the {link('Terms of Use', TERMS_URL)} and{' '}
        {link('Community Guidelines', GUIDELINES_URL)}.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.xxl,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.lg,
    marginTop: Spacing.xs,
    textAlign: 'center',
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
    lineHeight: 19,
    textAlign: 'center',
  },
  rules: {
    alignSelf: 'stretch',
    gap: Spacing.md,
    marginVertical: Spacing.base,
  },
  rule: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  tick: {
    marginTop: 2,
  },
  ruleText: {
    flex: 1,
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
    lineHeight: 21,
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
