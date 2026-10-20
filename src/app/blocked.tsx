import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Message } from '@/components/message';
import { Screen, ScreenTitle } from '@/components/screen';
import { FontSize, Fonts, MaxFontScale, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useBlock } from '@/hooks/use-blocks';
import { useTheme } from '@/hooks/use-theme';
import { getBlockedAccounts, type BlockedAccount } from '@/services/blocks';

const AVATAR = 40;

/**
 * Everyone the viewer has blocked, with a way to undo each. Reached from
 * Settings. Only the viewer can read this list; nobody can see who has
 * blocked them.
 */
export default function BlockedScreen() {
  const colors = useTheme();
  const { user } = useAuth();

  const accounts = useQuery({
    queryKey: ['blocked-accounts', user?.id],
    queryFn: () => getBlockedAccounts(user!.id),
    enabled: !!user,
  });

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
        <ScreenTitle>Blocked accounts</ScreenTitle>
      </View>

      <FlatList
        data={accounts.data ?? []}
        keyExtractor={(account) => account.id}
        renderItem={({ item }) => <Account account={item} />}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          accounts.isPending ? (
            <ActivityIndicator style={styles.loading} color={colors.mutedForeground} />
          ) : accounts.error ? (
            <Message
              title="Could not load this list"
              body="Check your connection and try again."
              action={{ label: 'Try again', onPress: () => accounts.refetch() }}
            />
          ) : (
            <Message
              icon="ban-outline"
              title="Nobody blocked"
              body="Block an account from its profile to stop seeing its prompts."
            />
          )
        }
      />
    </Screen>
  );
}

function Account({ account }: { account: BlockedAccount }) {
  const colors = useTheme();
  const { setBlocked, busy } = useBlock(account.id);

  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => router.push({ pathname: '/profile/[id]', params: { id: account.id } })}
        style={styles.person}
        accessibilityRole="button"
        accessibilityLabel={`Open ${account.displayName}'s profile`}>
        {account.avatarUrl ? (
          <Image source={{ uri: account.avatarUrl }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: colors.muted }]}>
            <Text style={[styles.initial, { color: colors.secondaryForeground }]}>
              {account.displayName.charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
        <View style={styles.names}>
          <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1}>
            {account.displayName}
          </Text>
          {account.username && (
            <Text style={[styles.small, { color: colors.mutedForeground }]} numberOfLines={1}>
              @{account.username}
            </Text>
          )}
        </View>
      </Pressable>

      <Pressable
        onPress={() => setBlocked(false)}
        disabled={busy}
        hitSlop={6}
        style={({ pressed }) => [
          styles.unblock,
          { borderColor: colors.input, opacity: busy ? 0.5 : pressed ? 0.7 : 1 },
        ]}
        accessibilityRole="button"
        accessibilityLabel={`Unblock ${account.displayName}`}>
        <Text
          style={[styles.unblockLabel, { color: colors.foreground }]}
          maxFontSizeMultiplier={MaxFontScale.control}>
          Unblock
        </Text>
      </Pressable>
    </View>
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
  list: {
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.xxl,
  },
  loading: {
    marginTop: Spacing.xxl,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 64,
  },
  person: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: Radius.pill,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.md,
  },
  names: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.base,
  },
  small: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
  },
  unblock: {
    paddingHorizontal: Spacing.base,
    minHeight: 36,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: Radius.sm,
  },
  unblockLabel: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.sm,
  },
});
