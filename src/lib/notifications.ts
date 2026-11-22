/**
 * Push notifications: a follow, a like or a rating on your prompt, a new
 * prompt from someone you follow.
 *
 * The server decides what to send and to whom. This side has three jobs:
 *
 * 1. Ask permission, once and at a moment it makes sense (see
 *    offerNotifications), never at first launch. Android shows its own
 *    permission prompt only once; a "no" there is final short of the phone's
 *    settings, so our own question comes first and a "not now" costs nothing.
 * 2. Tell the server where this phone is while someone is signed in on it,
 *    and take that back when they sign out. The address is an Expo push
 *    token. It moves with the sign in: the server gives a phone to whoever
 *    registered it last.
 * 3. Open the right screen when a notification is tapped.
 *
 * Turning notifications off in Settings is remembered on the phone and
 * removes the phone from the server, so nothing is even sent.
 *
 * expo-notifications is native, and builds made before it was added do not
 * have it. Importing it there would crash the app on launch, so it is only
 * loaded when the native side exists; without it every function here does
 * nothing and reports notifications as unavailable.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Linking, Platform } from 'react-native';

import { dialog } from '@/components/dialog';
import { supabase } from '@/lib/supabase';

type Notifications = typeof import('expo-notifications');

// Expo Go has part of the native side but not all of it, and loading the
// module there throws, so it counts as having none.
const available =
  Constants.executionEnvironment !== ExecutionEnvironment.StoreClient &&
  requireOptionalNativeModule('ExpoPushTokenManager') != null;

// eslint-disable-next-line @typescript-eslint/no-require-imports -- only once the native side is known to exist
const load = () => require('expo-notifications') as Notifications;

/** The one Android channel. Its name shows in the phone's settings for Paro. */
const CHANNEL = 'default';

const OFF_KEY = 'paro:notifications-off';
const ASKED_KEY = 'paro:notifications-asked';
const TOKEN_KEY = 'paro:push-token';

/** The only places a notification may open. The data comes from outside the app. */
const OPENABLE = /^\/(prompt|profile)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export type NotificationsState =
  /** This build has no notifications in it. */
  | 'unavailable'
  /** Allowed by the phone and not turned off in Settings. */
  | 'on'
  /** Allowed by the phone, turned off in Settings. */
  | 'off'
  /** Never asked. */
  | 'not-asked'
  /** Refused at the phone's own prompt. Only the phone's settings can change it. */
  | 'blocked';

/** Call once at startup: how a notification behaves while the app is open. */
export function startNotifications() {
  if (!available) return;
  const Notifications = load();

  // Shown as a banner even with the app open: a new follower is worth seeing
  // straight away, and the feed does not otherwise update by itself.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });

  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Activity',
      description: 'New followers, likes and ratings on your prompts, and new prompts from people you follow',
      importance: Notifications.AndroidImportance.DEFAULT,
    }).catch(() => {});
  }
}

export async function notificationsState(): Promise<NotificationsState> {
  if (!available) return 'unavailable';

  const permission = await load().getPermissionsAsync();
  if (permission.granted) {
    return (await AsyncStorage.getItem(OFF_KEY).catch(() => null)) === '1' ? 'off' : 'on';
  }
  return permission.canAskAgain ? 'not-asked' : 'blocked';
}

/**
 * Registers this phone for the signed in user, if notifications are on.
 * Safe to call on every sign in and every launch: the server keeps one row
 * per phone.
 */
export async function registerPhone() {
  try {
    if ((await notificationsState()) !== 'on') return;

    const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId;
    const { data: token } = await load().getExpoPushTokenAsync({ projectId });
    const { error } = await supabase.rpc('register_push_token', {
      push_token: token,
      device_platform: Platform.OS,
    });
    if (error) throw error;
    await AsyncStorage.setItem(TOKEN_KEY, token);
  } catch (error) {
    // No Play services, no connection, an emulator: notifications simply do
    // not arrive. Nothing the person can do about it from here.
    console.warn('Could not register for notifications', error);
  }
}

/** How long taking the phone back may take before it counts as failed. */
const FORGET_TIMEOUT_MS = 5000;

/**
 * Takes this phone back from the server. Must run while still signed in: the
 * server only removes a token for its own account.
 *
 * False when the server could not be told, for instance offline. The phone
 * then still gets this account's notifications until someone signs in on it
 * again, so the caller says so. The token is kept, so a later attempt can
 * still remove it.
 */
export async function forgetPhone(): Promise<boolean> {
  try {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (!token) return true;

    // A stalled connection would otherwise hold the Sign out button forever.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FORGET_TIMEOUT_MS);
    try {
      const { error } = await supabase
        .rpc('unregister_push_token', { push_token: token })
        .abortSignal(controller.signal);
      if (error) throw error;
    } finally {
      clearTimeout(timer);
    }

    await AsyncStorage.removeItem(TOKEN_KEY);
    return true;
  } catch (error) {
    console.warn('Could not remove this phone from notifications', error);
    return false;
  }
}

/**
 * Turns notifications on, asking the phone for permission if it has not been
 * asked. False when the phone refused; then only its settings can allow it.
 */
export async function enableNotifications(): Promise<boolean> {
  if (!available) return false;

  let permission = await load().getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) {
    permission = await load().requestPermissionsAsync();
  }
  if (!permission.granted) return false;

  await AsyncStorage.removeItem(OFF_KEY).catch(() => {});
  await registerPhone();
  return true;
}

/**
 * Turns notifications off for this phone, without touching the phone's own
 * setting. False when the server could not be told, in which case they are
 * left on, so the switch does not claim something that is not true.
 */
export async function disableNotifications(): Promise<boolean> {
  if (!(await forgetPhone())) return false;
  await AsyncStorage.setItem(OFF_KEY, '1').catch(() => {});
  return true;
}

/** For the Settings switch when the phone itself has refused. */
export function openPhoneNotificationSettings() {
  Linking.openSettings().catch(() => {});
}

const OFFERS = {
  posted: 'Get a notification when someone likes or rates your prompt, or follows you.',
  followed: 'Get a notification when the people you follow post something new.',
} as const;

/**
 * Asks, once per phone, whether to turn notifications on, right after the
 * person has done something a notification would follow from. Does nothing
 * if they have already answered, here or at the phone's own prompt.
 */
export async function offerNotifications(after: keyof typeof OFFERS) {
  if ((await notificationsState()) !== 'not-asked') return;
  if ((await AsyncStorage.getItem(ASKED_KEY).catch(() => '1')) === '1') return;
  await AsyncStorage.setItem(ASKED_KEY, '1').catch(() => {});

  dialog.alert('Turn on notifications?', OFFERS[after], [
    { text: 'Not now', style: 'cancel' },
    { text: 'Turn on', onPress: () => void enableNotifications() },
  ]);
}

/**
 * Runs `callback` whenever a notification arrives while the app is open, so a
 * screen can refresh. Returns the way to stop.
 */
export function onNotificationReceived(callback: () => void): () => void {
  if (!available) return () => {};
  const subscription = load().addNotificationReceivedListener(callback);
  return () => subscription.remove();
}

/**
 * Opens the prompt or profile a tapped notification is about. Mounted once,
 * at the root. Covers both a tap while the app is running and the tap that
 * launched it.
 */
export function useNotificationTaps() {
  useEffect(() => {
    if (!available) return;
    const Notifications = load();

    const open = (response: import('expo-notifications').NotificationResponse | null) => {
      const url = response?.notification.request.content.data?.url;
      if (typeof url !== 'string' || !OPENABLE.test(url)) return;
      router.push(url as Href);
    };

    // The tap that started the app, read once and then cleared, so reopening
    // the app later does not jump to the same place again.
    const launchedBy = Notifications.getLastNotificationResponse();
    if (launchedBy) {
      Notifications.clearLastNotificationResponse();
      open(launchedBy);
    }

    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, []);
}
