import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Dimensions, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, SlideInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Duration, FontSize, Fonts, MaxFontScale, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Paro's own popups, in place of the phone's. Android's system dialogs ignore
 * the app's fonts, colours and dark mode, so every confirmation and menu
 * looked like it came from another app.
 *
 * Two shapes, both called from anywhere, including from outside a component
 * (a failed request in a mutation's onError):
 *
 * - dialog.alert: a card in the middle of the screen, for messages and
 *   confirmations. Same arguments as React Native's Alert.alert
 * - dialog.menu: a sheet from the bottom with a row per option, for the ⋯
 *   menus, the same look as the long press sheet on a card
 *
 * One is shown at a time. Choosing a button closes it first and then runs the
 * button's action, so an action can open the next dialog, like Block then
 * "Block this account?".
 */

export type DialogButton = {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
};

export type MenuOption = {
  text: string;
  icon: keyof typeof Ionicons.glyphMap;
  destructive?: boolean;
  onPress: () => void;
};

type Shown =
  | { kind: 'alert'; title: string; message?: string; buttons: DialogButton[] }
  | { kind: 'menu'; title?: string; options: MenuOption[] };

let show: ((dialog: Shown) => void) | null = null;

/** Long enough for Android to take the popup window down. */
const CLOSE_MS = 120;

// The app is portrait only, so the screen size never changes while it runs.
const screen = Dimensions.get('screen');
const screenSize = { width: screen.width, height: screen.height };

export const dialog = {
  alert(title: string, message?: string, buttons?: DialogButton[]) {
    show?.({ kind: 'alert', title, message, buttons: buttons?.length ? buttons : [{ text: 'OK' }] });
  },
  menu(title: string | undefined, options: MenuOption[]) {
    show?.({ kind: 'menu', title, options });
  },
};

/** Mounted once at the root, above everything else, so a dialog covers any screen. */
export function DialogHost() {
  const [shown, setShown] = useState<Shown | null>(null);

  useEffect(() => {
    show = setShown;
    return () => {
      show = null;
    };
  }, []);

  const dismiss = () => setShown(null);
  // Close first, then act once the popup window is gone. Android drops a
  // screen opened while a popup window is still closing, so acting straight
  // away could leave Report doing nothing. The wait also lets an action open
  // the next dialog cleanly.
  const choose = (action?: () => void) => {
    setShown(null);
    if (action) setTimeout(action, CLOSE_MS);
  };

  // Back on Android, or a tap outside, is Cancel. On an alert that only
  // means something if it has a cancel button; one with no way out (a plain
  // message) is closed the same way.
  const cancel = () => {
    if (shown?.kind === 'alert') {
      choose(shown.buttons.find((button) => button.style === 'cancel')?.onPress);
    } else {
      dismiss();
    }
  };

  return (
    <Modal
      visible={!!shown}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={cancel}>
      {/* Sized to the whole screen. Drawn under the status bar, the popup
          window still measures itself without it, which left the menu sheet
          floating a status bar's height above the bottom of the screen. */}
      <View style={screenSize}>
        {shown?.kind === 'alert' && <AlertCard dialog={shown} onChoose={choose} onCancel={cancel} />}
        {shown?.kind === 'menu' && <MenuSheet dialog={shown} onChoose={choose} onCancel={cancel} />}
      </View>
    </Modal>
  );
}

function Backdrop({ onPress }: { onPress: () => void }) {
  return (
    <Animated.View entering={FadeIn.duration(Duration.fast)} style={StyleSheet.absoluteFill}>
      <Pressable
        style={[StyleSheet.absoluteFill, styles.backdrop]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="Close"
      />
    </Animated.View>
  );
}

function AlertCard({
  dialog,
  onChoose,
  onCancel,
}: {
  dialog: Extract<Shown, { kind: 'alert' }>;
  onChoose: (action?: () => void) => void;
  onCancel: () => void;
}) {
  const colors = useTheme();
  // Cancel first: on the left in a row, at the bottom of a stack.
  const buttons = [...dialog.buttons].sort(
    (a, b) => Number(b.style === 'cancel') - Number(a.style === 'cancel')
  );
  const stacked = buttons.length > 2;
  if (stacked) buttons.reverse();

  return (
    <View style={styles.centre}>
      <Backdrop onPress={onCancel} />
      <Animated.View
        entering={ZoomIn.duration(Duration.fast).withInitialValues({ transform: [{ scale: 0.94 }] })}
        style={[styles.card, { backgroundColor: colors.background, borderColor: colors.border }]}
        accessibilityViewIsModal
        accessibilityRole="alert">
        <Text style={[styles.title, { color: colors.foreground }]}>{dialog.title}</Text>
        {dialog.message && (
          <Text style={[styles.message, { color: colors.mutedForeground }]}>{dialog.message}</Text>
        )}
        <View style={[styles.buttons, stacked && styles.stacked]}>
          {buttons.map((button) => (
            <CardButton key={button.text} button={button} onPress={() => onChoose(button.onPress)} />
          ))}
        </View>
      </Animated.View>
    </View>
  );
}

/** Cancel is outlined; the action is filled, in red when it destroys something. */
function CardButton({ button, onPress }: { button: DialogButton; onPress: () => void }) {
  const colors = useTheme();
  const kind = button.style ?? 'default';
  const background =
    kind === 'cancel' ? 'transparent' : kind === 'destructive' ? colors.destructive : colors.primary;
  const color =
    kind === 'cancel' ? colors.foreground : kind === 'destructive' ? '#fff' : colors.primaryForeground;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: background, opacity: pressed ? 0.8 : 1 },
        kind === 'cancel' && { borderWidth: 1, borderColor: colors.input },
      ]}
      accessibilityRole="button">
      <Text style={[styles.buttonLabel, { color }]} maxFontSizeMultiplier={MaxFontScale.control}>
        {button.text}
      </Text>
    </Pressable>
  );
}

function MenuSheet({
  dialog,
  onChoose,
  onCancel,
}: {
  dialog: Extract<Shown, { kind: 'menu' }>;
  onChoose: (action?: () => void) => void;
  onCancel: () => void;
}) {
  const colors = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.bottom}>
      <Backdrop onPress={onCancel} />
      <Animated.View
        entering={SlideInDown.duration(Duration.base)}
        style={[
          styles.sheet,
          { backgroundColor: colors.background, paddingBottom: insets.bottom + Spacing.sm },
        ]}
        accessibilityViewIsModal>
        <View style={[styles.grabber, { backgroundColor: colors.border }]} />
        {dialog.title && (
          <Text style={[styles.sheetTitle, { color: colors.foreground }]} numberOfLines={2}>
            {dialog.title}
          </Text>
        )}
        {dialog.options.map((option) => {
          const color = option.destructive ? colors.destructive : colors.foreground;
          return (
            <Pressable
              key={option.text}
              onPress={() => onChoose(option.onPress)}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.secondary }]}
              accessibilityRole="button">
              <Ionicons name={option.icon} size={22} color={color} />
              <Text style={[styles.rowLabel, { color }]}>{option.text}</Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={onCancel}
          style={({ pressed }) => [
            styles.row,
            styles.cancelRow,
            { borderTopColor: colors.border },
            pressed && { backgroundColor: colors.secondary },
          ]}
          accessibilityRole="button">
          <Ionicons name="close" size={22} color={colors.mutedForeground} />
          <Text style={[styles.rowLabel, { color: colors.mutedForeground }]}>Cancel</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  centre: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
    padding: Spacing.lg,
    gap: Spacing.sm,
    borderRadius: Radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.lg,
    letterSpacing: -0.3,
  },
  message: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
    lineHeight: 22,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.base,
  },
  stacked: {
    flexDirection: 'column',
  },
  button: {
    flexGrow: 1,
    flexBasis: 0,
    minHeight: TouchTarget,
    paddingHorizontal: Spacing.base,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.base,
  },
  buttonLabel: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.base,
    textAlign: 'center',
  },
  bottom: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    paddingTop: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: Radius.pill,
    marginBottom: Spacing.md,
  },
  sheetTitle: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.lg,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.base,
    minHeight: 52,
    paddingHorizontal: Spacing.md,
    borderRadius: 8,
  },
  rowLabel: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
  },
  cancelRow: {
    marginTop: Spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderRadius: 0,
  },
});
