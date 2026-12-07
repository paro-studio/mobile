import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button } from '@/components/button';
import { FollowButton } from '@/components/follow-button';
import { GoogleSignInButton } from '@/components/google-sign-in';
import { Message } from '@/components/message';
import { PromptImage } from '@/components/prompt-image';
import { Screen, ScreenTitle } from '@/components/screen';
import { FontSize, Fonts, MaxFontScale, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useActivitySeen, useMarkActivitySeen } from '@/hooks/use-activity';
import { useAuth } from '@/hooks/use-auth';
import { useFollowToggle } from '@/hooks/use-social';
import { useTheme } from '@/hooks/use-theme';
import {
  enableNotifications,
  notificationsState,
  openPhoneNotificationSettings,
  type NotificationsState,
} from '@/lib/notifications';
import { ago, groupByAge } from '@/lib/activity-time';
import { getActivity, type Actor, type ActivityItem } from '@/services/activity';

const AVATAR = 40;
const THUMB = 44;
const DAY = 24 * 60 * 60 * 1000;

/**
 * Activity: new followers, and likes and ratings on your prompts, newest
 * first. Reached from the bell on the Feed.
 *
 * Tapping the person opens their profile. Tapping anywhere else on a row
 * opens what it is about: the prompt for a like or a rating, the person for a
 * follow. Rows that arrived since the last visit are tinted gold, once.
 */
export default function ActivityScreen() {
  const colors = useTheme();
  const { user } = useAuth();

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
        <ScreenTitle>Activity</ScreenTitle>
      </View>

      {user ? (
        <ActivityList userId={user.id} />
      ) : (
        <Message
          icon="notifications-outline"
          title="See who follows you"
          body="Sign in to see your new followers, and who likes and rates your prompts.">
          <GoogleSignInButton />
        </Message>
      )}
    </Screen>
  );
}

function ActivityList({ userId }: { userId: string }) {
  const colors = useTheme();
  const seen = useActivitySeen();
  const markSeen = useMarkActivitySeen();

  // What counted as seen when the screen opened. Kept for the whole visit,
  // so the new rows stay tinted while they are being read.
  // Set during render, once, as soon as the stored value is known: React
  // allows this, and it saves a second render that an effect would cost.
  const [seenBefore, setSeenBefore] = useState<string | null | undefined>(undefined);
  if (seenBefore === undefined && !seen.isPending) setSeenBefore(seen.data ?? null);

  const activity = useQuery({
    queryKey: ['activity', userId],
    queryFn: () => getActivity(userId),
    // Always fresh on opening: this screen is where people come to check.
    staleTime: 0,
  });

  const newestAt = activity.data?.[0]?.at;
  useEffect(() => {
    if (newestAt) markSeen(newestAt);
    // markSeen is a new function each render; the time is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newestAt]);

  const sections = useMemo(() => groupByAge(activity.data ?? []), [activity.data]);
  // "5m ago" is measured from when the list was loaded, which is when the
  // rows were true, rather than reading the clock on every render.
  const now = activity.dataUpdatedAt;

  return (
    <SectionList
      sections={sections}
      keyExtractor={(item) => item.key}
      renderItem={({ item }) => (
        <Row
          item={item}
          now={now}
          fresh={!!seenBefore && Date.parse(item.at) > Date.parse(seenBefore)}
        />
      )}
      renderSectionHeader={({ section }) => (
        <Text style={[styles.sectionTitle, { color: colors.mutedForeground, backgroundColor: colors.background }]}>
          {section.title}
        </Text>
      )}
      ListHeaderComponent={<NotificationsNudge />}
      contentContainerStyle={styles.list}
      refreshControl={
        <RefreshControl
          refreshing={activity.isRefetching}
          onRefresh={() => activity.refetch()}
          tintColor={colors.mutedForeground}
          colors={[colors.gold]}
        />
      }
      ListEmptyComponent={
        activity.isPending ? (
          <ActivityIndicator style={styles.loading} color={colors.mutedForeground} />
        ) : activity.error ? (
          <Message
            title="Could not load your activity"
            body="Check your connection and pull down to try again."
            action={{ label: 'Try again', onPress: () => activity.refetch() }}
          />
        ) : (
          <Message
            icon="notifications-outline"
            title="Nothing here yet"
            body="When someone follows you, or likes or rates one of your prompts, it shows up here."
          />
        )
      }
    />
  );
}

const handle = (actor: Actor) => (actor.username ? `@${actor.username}` : actor.displayName);

const openProfile = (id: string) => router.push({ pathname: '/profile/[id]', params: { id } });
const openPrompt = (id: string) => router.push({ pathname: '/prompt/[id]', params: { id } });

function Row({ item, now, fresh }: { item: ActivityItem; now: number; fresh: boolean }) {
  const colors = useTheme();
  const who = handle(item.actor);

  const what =
    item.kind === 'follow'
      ? 'started following you'
      : item.kind === 'like'
        ? `liked "${item.prompt.title}"`
        : `rated "${item.prompt.title}"`;

  return (
    <Pressable
      onPress={() => (item.kind === 'follow' ? openProfile(item.actor.id) : openPrompt(item.prompt.id))}
      style={({ pressed }) => [
        styles.row,
        fresh && { backgroundColor: colors.secondary },
        pressed && { opacity: 0.7 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${who} ${what}${item.kind === 'rating' ? `, ${item.rating} stars` : ''}, ${ago(item.at, now)} ago`}>
      {fresh && <View style={[styles.freshMark, { backgroundColor: colors.gold }]} />}

      <Pressable
        onPress={() => openProfile(item.actor.id)}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityLabel={`Open ${who}'s profile`}>
        <Avatar actor={item.actor} />
      </Pressable>

      <View style={styles.body}>
        <Text style={[styles.sentence, { color: colors.foreground }]} numberOfLines={3}>
          <Text style={styles.who} onPress={() => openProfile(item.actor.id)}>
            {who}
          </Text>{' '}
          {what}
          <Text style={{ color: colors.mutedForeground }}> · {ago(item.at, now)}</Text>
        </Text>
        {item.kind === 'rating' && <Stars rating={item.rating} />}
      </View>

      {item.kind === 'follow' && <FollowBack item={item} />}

      {item.kind !== 'follow' && (
        <PromptImage
          imageUrl={item.prompt.imageUrl}
          style={[styles.thumb, { backgroundColor: colors.muted }]}
          contentFit="cover"
          recyclingKey={item.prompt.id}
          accessibilityIgnoresInvertColors
        />
      )}
    </Pressable>
  );
}

/**
 * Follow back, on a "started following you" row. Becomes Following once you
 * do, and works like every other Follow button: at once, undone on failure.
 */
function FollowBack({ item }: { item: Extract<ActivityItem, { kind: 'follow' }> }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const queryKey = ['activity', user?.id];

  const toggle = useFollowToggle({
    personId: item.actor.id,
    following: item.followingBack,
    queryKey,
    showFollowing: (active) =>
      queryClient.setQueryData<ActivityItem[]>(queryKey, (list) =>
        list?.map((row) =>
          row.kind === 'follow' && row.actor.id === item.actor.id ? { ...row, followingBack: active } : row
        )
      ),
  });

  return (
    <FollowButton following={item.followingBack} onPress={toggle} name={handle(item.actor)} label="Follow back" />
  );
}

function Avatar({ actor }: { actor: Actor }) {
  const colors = useTheme();

  return actor.avatarUrl ? (
    <Image source={{ uri: actor.avatarUrl }} style={styles.avatar} />
  ) : (
    <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: colors.muted }]}>
      <Text style={[styles.initial, { color: colors.secondaryForeground }]}>
        {actor.displayName.charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}

function Stars({ rating }: { rating: number }) {
  const colors = useTheme();

  return (
    <View style={styles.stars} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[1, 2, 3, 4, 5].map((star) => (
        <Ionicons key={star} name={star <= rating ? 'star' : 'star-outline'} size={13} color={colors.goldInk} />
      ))}
    </View>
  );
}

/** Hidden for this long after "Not now", so it reminds without nagging. */
const NUDGE_SNOOZE = 30 * DAY;
const NUDGE_KEY = 'paro:activity-nudge-hidden-until';

/**
 * A reminder that notifications exist, shown only while they are not on.
 * Settings keeps the real switch; this is the moment the offer makes sense,
 * with the list of what notifications would have said right below it.
 */
function NotificationsNudge() {
  const colors = useTheme();
  const [state, setState] = useState<NotificationsState>();
  const [hidden, setHidden] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    const read = () => notificationsState().then((next) => current && setState(next));
    read();
    AsyncStorage.getItem(NUDGE_KEY)
      .catch(() => null)
      .then((until) => current && setHidden(!!until && Number(until) > Date.now()));
    // Back from the phone's settings, the answer may have changed.
    const subscription = AppState.addEventListener('change', (next) => next === 'active' && read());
    return () => {
      current = false;
      subscription.remove();
    };
  }, []);

  if (hidden || !state || state === 'on' || state === 'unavailable') return null;

  const blocked = state === 'blocked';

  const snooze = () => {
    setHidden(true);
    void AsyncStorage.setItem(NUDGE_KEY, String(Date.now() + NUDGE_SNOOZE)).catch(() => {});
  };

  const turnOn = async () => {
    if (blocked) {
      openPhoneNotificationSettings();
      return;
    }
    setBusy(true);
    try {
      await enableNotifications();
      setState(await notificationsState());
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.nudge, { borderColor: colors.border, backgroundColor: colors.card }]}>
      <View style={styles.nudgeTop}>
        <Ionicons name="notifications-outline" size={20} color={colors.goldInk} />
        <Text style={[styles.nudgeText, { color: colors.foreground }]}>
          {blocked
            ? 'Notifications are blocked for Paro on this phone. Allow them to hear about new followers, likes and ratings.'
            : 'Get a notification when someone follows you, or likes or rates your prompt.'}
        </Text>
      </View>
      <View style={styles.nudgeActions}>
        <Pressable onPress={snooze} hitSlop={8} style={styles.notNow} accessibilityRole="button">
          <Text
            style={[styles.notNowLabel, { color: colors.mutedForeground }]}
            maxFontSizeMultiplier={MaxFontScale.control}>
            Not now
          </Text>
        </Pressable>
        <Button label={blocked ? 'Open phone settings' : 'Turn on'} onPress={turnOn} loading={busy} />
      </View>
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
    paddingBottom: Spacing.xxl,
  },
  loading: {
    marginTop: Spacing.xxl,
  },
  sectionTitle: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.sm,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 64,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
  },
  freshMark: {
    position: 'absolute',
    left: 0,
    top: Spacing.sm,
    bottom: Spacing.sm,
    width: 3,
    borderRadius: Radius.pill,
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
  body: {
    flex: 1,
    gap: Spacing.xs,
  },
  sentence: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
    lineHeight: 21,
  },
  who: {
    fontFamily: Fonts.sansSemibold,
  },
  stars: {
    flexDirection: 'row',
    gap: 2,
  },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: Radius.base,
  },
  nudge: {
    marginHorizontal: Spacing.base,
    marginTop: Spacing.sm,
    padding: Spacing.base,
    gap: Spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.base,
  },
  nudgeTop: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  nudgeText: {
    flex: 1,
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
    lineHeight: 21,
  },
  nudgeActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: Spacing.base,
  },
  notNow: {
    minHeight: TouchTarget,
    justifyContent: 'center',
    paddingHorizontal: Spacing.sm,
  },
  notNowLabel: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.sm,
  },
});
