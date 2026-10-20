import Ionicons from '@expo/vector-icons/Ionicons';
import { requireOptionalNativeModule } from 'expo';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { dialog } from '@/components/dialog';
import { Screen, ScreenTitle } from '@/components/screen';
import { Colors, FontSize, Fonts, Spacing, TouchTarget } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { setAppearance, useAppearance, type AppearanceChoice } from '@/lib/appearance';
import {
  disableNotifications,
  enableNotifications,
  notificationsState,
  openPhoneNotificationSettings,
  type NotificationsState,
} from '@/lib/notifications';
import { DISCORD_URL, SITE_URL, SUPPORT_EMAIL } from '@/lib/share';

// The store build number, so a tester can say exactly which build they are on.
// Read straight from the native side, which is missing in some older builds.
const BUILD: string | undefined =
  requireOptionalNativeModule('ExpoApplication')?.nativeBuildVersion ?? undefined;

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
    <Screen bottom>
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

        <NotificationsSection />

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
                      const phoneForgotten = await signOut();
                      router.dismissTo('/');
                      if (!phoneForgotten) {
                        dialog.alert(
                          'Signed out',
                          'This phone could not be taken off your notifications, probably because the connection dropped. It may keep getting them until someone signs in here again. To stop them now, turn off notifications for Paro in the phone\'s settings.'
                        );
                      }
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
          {BUILD ? ` (${BUILD})` : ''}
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

/**
 * One switch for notifications. Hidden in a build that has none. The phone's
 * own permission sits above this switch: once refused there, only the phone's
 * settings can allow it again, so that is where the switch sends people.
 */
function NotificationsSection() {
  const colors = useTheme();
  const [state, setState] = useState<NotificationsState>();
  const [busy, setBusy] = useState(false);

  // Read again whenever the app comes back to the front: the person may have
  // just changed the permission in the phone's settings.
  useEffect(() => {
    let current = true;
    const read = () => notificationsState().then((next) => current && setState(next));
    read();
    const subscription = AppState.addEventListener('change', (next) => next === 'active' && read());
    return () => {
      current = false;
      subscription.remove();
    };
  }, []);

  if (!state || state === 'unavailable') return null;

  const toggle = async (on: boolean) => {
    if (on && state === 'blocked') {
      dialog.alert(
        'Notifications are blocked',
        'Paro is not allowed to send notifications on this phone. You can allow it in the phone\'s settings.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open settings', onPress: openPhoneNotificationSettings },
        ]
      );
      return;
    }

    setBusy(true);
    try {
      if (on) {
        await enableNotifications();
      } else if (!(await disableNotifications())) {
        dialog.alert('Notifications are still on', 'Check your connection and try again.');
      }
      setState(await notificationsState());
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="Notifications">
      <View style={styles.row}>
        <Ionicons name="notifications-outline" size={20} color={colors.foreground} />
        <View style={styles.rowText}>
          <Text style={[styles.rowLabel, { color: colors.foreground }]}>Notifications</Text>
          <Text style={[styles.rowHint, { color: colors.mutedForeground }]}>
            New followers, likes and ratings on your prompts, and new prompts from people you follow
          </Text>
        </View>
        <Switch
          value={state === 'on'}
          onValueChange={toggle}
          disabled={busy}
          trackColor={{ false: colors.input, true: colors.gold }}
          // Light in both themes: the dark background colour made the knob
          // vanish against the dark page.
          thumbColor={Colors.light.background}
          accessibilityLabel="Notifications"
        />
      </View>
    </Section>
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
  rowText: {
    flex: 1,
    gap: 2,
    paddingVertical: Spacing.md,
  },
  rowHint: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
    lineHeight: 18,
  },
  version: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
    textAlign: 'center',
  },
});
