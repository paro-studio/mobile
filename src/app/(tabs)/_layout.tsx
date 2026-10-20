import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Tabs } from 'expo-router';
import { StyleSheet, View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Fonts, Radius } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';

/** The bar's own height, above whatever the phone's navigation area needs. */
const BAR_HEIGHT = 58;

type IconName = keyof typeof Ionicons.glyphMap;

/**
 * Five tabs. Five is the most a tab bar can hold and stay scannable, and Paro
 * has exactly five things worth a permanent place.
 *
 * All five stay visible when signed out. Library and You show a signed out
 * state rather than disappearing, because a tab bar that changes shape on sign
 * in is disorienting.
 *
 * Paro's look: every tab has a label, the selected one fills in, Create is a
 * gold circle (round like the Paro mark), and You is your own photo once
 * signed in.
 *
 * The bar grows by the phone's bottom inset, so the system's back, home and
 * recents buttons (or the gesture bar) never sit on top of it.
 *
 * Using the classic JS tab bar rather than NativeTabs: Create needs to look
 * different from its neighbours, and NativeTabs is still marked unstable.
 */
export default function TabsLayout() {
  const colors = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: BAR_HEIGHT + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom + 6,
        },
        // Labels sit under icons in a bar of fixed height, as on the system's own
        // tab bars, so they keep their size; the icons carry the meaning.
        tabBarAllowFontScaling: false,
        tabBarLabelStyle: styles.label,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Feed',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon focused={focused} color={color} icon="grid" />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon focused={focused} color={color} icon="search" />
          ),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create',
          tabBarIcon: ({ focused }) => (
            <View
              style={[
                styles.create,
                { backgroundColor: colors.gold, opacity: focused ? 1 : 0.92 },
              ]}>
              {/* Dark on the gold in both themes; the light theme's primaryForeground is near white. */}
              <Ionicons name="add" size={18} color={colors.accentForeground} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Library',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon focused={focused} color={color} icon="bookmark" />
          ),
        }}
      />
      <Tabs.Screen
        name="you"
        options={{
          title: 'You',
          tabBarIcon: ({ color, focused }) => <YouIcon focused={focused} color={color} />,
        }}
      />
    </Tabs>
  );
}

/** Outline when idle, filled when selected. */
function TabIcon({ icon, color, focused }: { icon: string; color: ColorValue; focused: boolean }) {
  const name = (focused ? icon : `${icon}-outline`) as IconName;
  return (
    <View style={styles.iconWrap}>
      <Ionicons name={name} size={22} color={color} />
    </View>
  );
}

/** Your photo once signed in, ringed in gold when selected; a person otherwise. */
function YouIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
  const colors = useTheme();
  const { profile } = useAuth();

  return (
    <View style={styles.iconWrap}>
      {profile?.avatarUrl ? (
        <Image
          source={{ uri: profile.avatarUrl }}
          style={[styles.avatar, { borderColor: focused ? colors.gold : 'transparent' }]}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Ionicons name={focused ? 'person' : 'person-outline'} size={22} color={color} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    fontFamily: Fonts.sansMedium,
    fontSize: 11,
    letterSpacing: 0.2,
    marginTop: 2,
  },
  iconWrap: {
    alignItems: 'center',
  },
  // A little larger than the 22pt icons beside it, so it reads as the main
  // action without towering over them.
  create: {
    width: 28,
    height: 28,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 24,
    height: 24,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
  },
});
