import Ionicons from '@expo/vector-icons/Ionicons';
import { requireOptionalNativeModule } from 'expo';
import { Directory, File, Paths } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { dialog } from '@/components/dialog';
import { Duration, FontSize, Fonts, Radius, Spacing, TouchTarget } from '@/constants/theme';

/**
 * Expo Go does not ship the native side of the SDK 57 media library, and
 * importing it there throws before this screen can load. So it is loaded only
 * when Save is tapped, and the button is hidden where the module is missing.
 * The development build and the store app have it.
 */
const canSaveToPhotos = requireOptionalNativeModule('ExpoMediaLibraryNext') != null;

/** Every image the app shows lives in the project's public storage. */
const STORAGE_PREFIX = `${process.env.EXPO_PUBLIC_SUPABASE_URL?.trim()}/storage/v1/object/public/`;

const isParoImage = (uri: unknown) => typeof uri === 'string' && uri.startsWith(STORAGE_PREFIX);

const MAX_ZOOM = 4;
const DOUBLE_TAP_ZOOM = 2.5;
/** How far down a drag has to go before letting go closes the viewer. */
const DISMISS_DISTANCE = 120;

/**
 * The full screen image viewer. Black background, pinch and
 * pan to zoom, double tap to zoom in or out, swipe down to close, tap to hide
 * the controls.
 *
 * Always black, whatever the theme: images are judged against black, which is
 * also what every photo viewer on the phone does.
 *
 * Open with router.push({ pathname: '/viewer', params: { uri, title } }).
 */
export default function ImageViewer() {
  const insets = useSafeAreaInsets();
  const { uri, title } = useLocalSearchParams<{ uri: string; title?: string }>();
  const [chromeVisible, setChromeVisible] = useState(true);
  // The address arrives as a route param, and a link from outside the app can
  // open this screen. Only Paro's own stored images are shown or saved.
  const [failed, setFailed] = useState(!isParoImage(uri));
  // Springs and timings below already follow the phone's "Remove animations"
  // setting (Reanimated's default); the image fade is ours to switch off.
  const reduceMotion = useReducedMotion();

  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);
  /** The swipe down to dismiss offset, only used while not zoomed. */
  const dismissY = useSharedValue(0);

  const close = () => router.back();
  const toggleChrome = () => setChromeVisible((visible) => !visible);

  const resetZoom = () => {
    'worklet';
    scale.value = withTiming(1);
    savedScale.value = 1;
    x.value = withTiming(0);
    y.value = withTiming(0);
    savedX.value = 0;
    savedY.value = 0;
  };

  const pinch = Gesture.Pinch()
    .onUpdate((event) => {
      scale.value = Math.min(Math.max(savedScale.value * event.scale, 0.8), MAX_ZOOM);
    })
    .onEnd(() => {
      if (scale.value <= 1) resetZoom();
      else savedScale.value = scale.value;
    });

  const pan = Gesture.Pan()
    .averageTouches(true)
    .onUpdate((event) => {
      if (savedScale.value > 1) {
        x.value = savedX.value + event.translationX;
        y.value = savedY.value + event.translationY;
      } else {
        dismissY.value = Math.max(event.translationY, 0);
      }
    })
    .onEnd((event) => {
      if (savedScale.value > 1) {
        savedX.value = x.value;
        savedY.value = y.value;
        return;
      }
      if (dismissY.value > DISMISS_DISTANCE || event.velocityY > 1200) {
        scheduleOnRN(close);
      } else {
        dismissY.value = withSpring(0);
      }
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      if (savedScale.value > 1) {
        resetZoom();
      } else {
        scale.value = withTiming(DOUBLE_TAP_ZOOM);
        savedScale.value = DOUBLE_TAP_ZOOM;
      }
    });

  const singleTap = Gesture.Tap().onEnd(() => {
    scheduleOnRN(toggleChrome);
  });

  const gesture = Gesture.Simultaneous(
    pinch,
    pan,
    Gesture.Exclusive(doubleTap, singleTap)
  );

  const imageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value + dismissY.value },
      { scale: scale.value * interpolate(dismissY.value, [0, 400], [1, 0.85], 'clamp') },
    ],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(dismissY.value, [0, 300], [1, 0.3], 'clamp'),
  }));

  return (
    <View style={styles.root}>
      {/* Light icons over the black backdrop, whatever the app's theme. */}
      <StatusBar style="light" />
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]} />

      <GestureDetector gesture={gesture}>
        <Animated.View style={[styles.stage, imageStyle]}>
          {failed ? (
            <Text style={styles.error}>Could not load image</Text>
          ) : (
            <Image
              source={{ uri }}
              style={styles.image}
              contentFit="contain"
              transition={reduceMotion ? 0 : Duration.fast}
              onError={() => setFailed(true)}
              accessibilityLabel={title}
            />
          )}
        </Animated.View>
      </GestureDetector>

      {chromeVisible && (
        <>
          <View style={[styles.topBar, { paddingTop: insets.top + Spacing.sm }]}>
            <RoundButton icon="close" label="Close" onPress={close} />
          </View>
          {!failed && canSaveToPhotos && (
            <View style={[styles.bottomBar, { paddingBottom: insets.bottom + Spacing.base }]}>
              <SaveButton uri={uri} />
            </View>
          )}
        </>
      )}
    </View>
  );
}

function RoundButton({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={styles.roundButton}
      accessibilityRole="button"
      accessibilityLabel={label}>
      <Ionicons name={icon} size={22} color="#fff" />
    </Pressable>
  );
}

/**
 * Save to Photos. Downloads to the cache, adds it to the photo library, then
 * removes the cached copy. Asks for write access only: the app never needs to
 * read the user's photos for this.
 */
function SaveButton({ uri }: { uri: string }) {
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');

  const save = async () => {
    setState('saving');
    let file: File | null = null;
    try {
      const MediaLibrary = await import('expo-media-library');
      const permission = await MediaLibrary.requestPermissionsAsync(true);
      if (!permission.granted) {
        dialog.alert('Photos access needed', 'Allow Paro to add photos in Settings to save images.');
        setState('idle');
        return;
      }

      file = await File.downloadFileAsync(uri, new Directory(Paths.cache));
      await MediaLibrary.Asset.create(file.uri);

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setState('saved');
      setTimeout(() => setState('idle'), 1500);
    } catch (error) {
      console.warn('Save image failed', error);
      dialog.alert('Could not save image', 'Please try again.');
      setState('idle');
    } finally {
      try {
        file?.delete();
      } catch {
        // Only the cache, the system clears it anyway.
      }
    }
  };

  return (
    <Pressable
      onPress={save}
      disabled={state !== 'idle'}
      style={styles.pill}
      accessibilityRole="button"
      accessibilityLabel="Save to Photos">
      {state === 'saving' ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <>
          <Ionicons name={state === 'saved' ? 'checkmark' : 'download-outline'} size={18} color="#fff" />
          <Text style={styles.pillLabel}>{state === 'saved' ? 'Saved' : 'Save to Photos'}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  backdrop: {
    backgroundColor: '#000',
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  error: {
    color: '#fff',
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    paddingHorizontal: Spacing.base,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  roundButton: {
    width: TouchTarget,
    height: TouchTarget,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    minHeight: TouchTarget,
    minWidth: 160,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255,255,255,0.15)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  pillLabel: {
    color: '#fff',
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.base,
  },
});
