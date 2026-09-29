import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';

import { FontSize, Fonts, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Five tabs. Five is the most a tab bar can
 * hold and stay scannable, and Paro has exactly five things worth a permanent
 * place.
 *
 * All five stay visible when signed out. Library and You show a signed out
 * state rather than disappearing, because a tab bar that changes shape on sign
 * in is disorienting.
 *
 * Using the classic JS tab bar rather than NativeTabs: Create needs to look
 * different from its neighbours, and NativeTabs is still marked unstable.
 */
export default function TabsLayout() {
  const colors = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
          height: Platform.select({ ios: 88, default: 64 }),
          paddingTop: 6,
        },
        // Labels sit under icons in a bar of fixed height, as on the system's own
        // tab bars, so they keep their size; the icons carry the meaning.
        tabBarAllowFontScaling: false,
        tabBarLabelStyle: {
          fontFamily: Fonts.sans,
          fontSize: FontSize.xs,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Feed',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="grid-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="search-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create',
          tabBarIcon: ({ size }) => (
            <View style={[styles.createButton, { backgroundColor: colors.primary }]}>
              <Ionicons name="add" size={size} color={colors.primaryForeground} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Library',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="bookmark-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="you"
        options={{
          title: 'You',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  createButton: {
    width: 40,
    height: 28,
    borderRadius: Radius.base,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
