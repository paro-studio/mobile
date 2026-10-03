import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { dialog } from '@/components/dialog';
import { Screen, ScreenTitle } from '@/components/screen';
import { FontSize, Fonts, Spacing, TouchTarget } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { setAppearance, useAppearance, type AppearanceChoice } from '@/lib/appearance';
import { DISCORD_URL, SITE_URL, SUPPORT_EMAIL } from '@/lib/share';

/**
 * Settings. Community pages that already exist on the
 * website open there rather than being rebuilt here.
 *
 * Delete account is required by Google Play and the App Store. It runs the
 * delete-account Edge Function in the web repo (web #134).
 */
export default function SettingsScreen() {
  const colors = useTheme();
  const { signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const openSite = (path: string) => WebBrowser.openBrowserAsync(`${SITE_URL}${path}`);

  return (
    <Screen>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <ScreenTitle>Settings</ScreenTitle>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Section title="Account">
          <Row icon="person-outline" label="Edit profile" onPress={() => router.push('/edit-profile')} />
          <Row icon="ban-outline" label="Blocked accounts" onPress={() => router.push('/blocked')} />
        </Section>

        <Section title="Appearance">
          <AppearancePicker />
        </Section>

        <Section title="Community">
          <Row icon="document-text-outline" label="Community guidelines" external onPress={() => openSite('/guidelines')} />
          <Row icon="reader-outline" label="Terms of use" external onPress={() => openSite('/terms')} />
          <Row icon="lock-closed-outline" label="Privacy policy" external onPress={() => openSite('/privacy')} />
          {/* Discord, not the website's /feedback page: that one needs you signed
              in on the website, and the browser this opens is not. */}
          <Row
            icon="chatbubble-ellipses-outline"
            label="Send feedback on Discord"
            external
            onPress={() => Linking.openURL(DISCORD_URL)}
          />
          <Row
            icon="help-circle-outline"
            label="Contact support"
            external
            onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
          />
        </Section>

        <Section>
          <Row
            icon="log-out-outline"
            label="Sign out"
            destructive
            busy={signingOut}
            onPress={() =>
              // Confirm, then back to the Feed, signed out and still browsable.
              dialog.alert('Sign out?', undefined, [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Sign out',
                  style: 'destructive',
                  onPress: async () => {
                    setSigningOut(true);
                    try {
                      await signOut();
                      router.dismissTo('/');
                    } finally {
                      setSigningOut(false);
                    }
                  },
                },
              ])
            }
          />
          <Row
            icon="trash-outline"
            label="Delete account"
            destructive
            onPress={() => router.push('/delete-account')}
          />
        </Section>

        <Text style={[styles.version, { color: colors.mutedForeground }]}>
          Paro {Constants.expoConfig?.version}
        </Text>
      </ScrollView>
    </Screen>
  );
}

function Section({ title, children }: { title?: string; children: React.ReactNode }) {
  const colors = useTheme();

  return (
    <View style={styles.section}>
      {title && <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>{title}</Text>}
      <View style={[styles.group, { borderColor: colors.border }]}>{children}</View>
    </View>
  );
}

const APPEARANCE_OPTIONS: { value: AppearanceChoice; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: 'system', label: 'Same as phone', icon: 'phone-portrait-outline' },
  { value: 'light', label: 'Light', icon: 'sunny-outline' },
  { value: 'dark', label: 'Dark', icon: 'moon-outline' },
];

/** System by default, with Light or Dark as an override. */
function AppearancePicker() {
  const colors = useTheme();
  const choice = useAppearance();

  return (
    <View accessibilityRole="radiogroup">
      {APPEARANCE_OPTIONS.map((option) => {
        const selected = option.value === choice;
        return (
          <Pressable
            key={option.value}
            onPress={() => setAppearance(option.value)}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.secondary }]}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}>
            <Ionicons name={option.icon} size={20} color={colors.foreground} />
            <Text style={[styles.rowLabel, { color: colors.foreground }]}>{option.label}</Text>
            {selected && <Ionicons name="checkmark" size={20} color={colors.foreground} />}
          </Pressable>
        );
      })}
    </View>
  );
}

function Row({
  icon,
  label,
  onPress,
  external,
  destructive,
  busy,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  external?: boolean;
  destructive?: boolean;
  busy?: boolean;
}) {
  const colors = useTheme();
  const color = destructive ? colors.destructive : colors.foreground;

  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.secondary }]}
      accessibilityRole={external ? 'link' : 'button'}>
      <Ionicons name={icon} size={20} color={color} />
      <Text style={[styles.rowLabel, { color }]}>{label}</Text>
      {busy ? (
        <ActivityIndicator color={colors.mutedForeground} />
      ) : (
        <Ionicons
          name={external ? 'open-outline' : 'chevron-forward'}
          size={16}
          color={colors.mutedForeground}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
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
    gap: Spacing.lg,
  },
  section: {
    gap: Spacing.sm,
  },
  sectionTitle: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.sm,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
  },
  group: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 52,
    paddingHorizontal: Spacing.base,
  },
  rowLabel: {
    flex: 1,
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
  },
  version: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
    textAlign: 'center',
  },
});
