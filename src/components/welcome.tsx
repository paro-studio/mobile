import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { usePathname } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GoogleSignInButton } from "@/components/google-sign-in";
import { PromptImage } from "@/components/prompt-image";
import {
  Duration,
  Fonts,
  FontSize,
  MaxFontScale,
  Radius,
  Spacing,
  TouchTarget,
} from "@/constants/theme";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";
import { GUIDELINES_URL, PRIVACY_URL, TERMS_URL } from "@/lib/terms";
import { closeWelcome } from "@/lib/welcome";
import { getFeedPage } from "@/services/prompts";

const COLUMNS = 3;
const PER_COLUMN = 4;
const FADE_STEPS = 0;
const GAP = Spacing.sm;
/** How long one column takes to travel the length of its pictures. Slow on purpose. */
const LOOP_MS = [42_000, 50_000, 46_000];

/**
 * The first thing someone sees the first time they open Paro: what it is,
 * over a wall of real prompts, with two ways in. Continue with Google, or
 * continue as a guest and browse, since nothing here needs an account until
 * you copy, like or post.
 *
 * Drawn over the app rather than as a route, so the feed is already loading
 * underneath and is there the moment this goes. Only on a normal open: a
 * shared link to a prompt or profile goes straight to it.
 */
export function Welcome({ closed }: { closed: boolean }) {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { user, sessionLoading } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(!closed);

  // The same newest prompts the feed underneath is loading, so the pictures
  // come from the image cache rather than a second download.
  const prompts = useQuery({
    queryKey: ["welcome-images"],
    queryFn: () => getFeedPage(0, { sort: "newest", tags: [] }),
    enabled: open && !user,
    staleTime: Infinity,
  });

  // Signing in, here or from an earlier install, is the end of the welcome.
  // Closed in memory as well as on the phone, or signing out later in the
  // same session would bring it back over the feed.
  if (user && open) setOpen(false);
  useEffect(() => {
    if (user) void closeWelcome();
  }, [user]);

  if (!open || user || sessionLoading || pathname !== "/") return null;

  const close = () => {
    setOpen(false);
    void closeWelcome();
  };

  const images = (prompts.data ?? [])
    .slice(0, COLUMNS * PER_COLUMN)
    .map((prompt) => prompt.imageUrl);
  const columns = Array.from({ length: COLUMNS }, (_, column) =>
    images.filter((_, index) => index % COLUMNS === column),
  );

  const link = (label: string, url: string) => (
    <Text
      style={[styles.link, { color: colors.foreground }]}
      onPress={() => WebBrowser.openBrowserAsync(url)}
      accessibilityRole="link"
    >
      {label}
    </Text>
  );

  return (
    <Animated.View
      exiting={FadeOut.duration(Duration.base)}
      style={[
        StyleSheet.absoluteFill,
        styles.screen,
        { backgroundColor: colors.background },
      ]}
    >
      <View
        style={styles.wall}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View style={styles.columns}>
          {columns.map((column, index) => (
            // Neighbouring columns drift in opposite directions.
            <DriftingColumn
              key={index}
              images={column}
              direction={index % 2 === 0 ? "up" : "down"}
              duration={LOOP_MS[index]}
            />
          ))}
        </View>
        <Fade color={colors.background} />
      </View>

      {/* Scrolls only when it does not fit: at the largest text sizes the
          words and buttons are taller than a small phone, and the wall of
          pictures above gives way first. */}
      <ScrollView
        style={styles.contentScroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + Spacing.lg },
        ]}
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brand}>
          <Image
            source={require("@/assets/images/logo.webp")}
            style={styles.logo}
            contentFit="contain"
          />
          <Text
            style={[styles.wordmark, { color: colors.goldInk }]}
            maxFontSizeMultiplier={MaxFontScale.tight}
          >
            PARO
          </Text>
        </View>

        <Text
          style={[styles.title, { color: colors.foreground }]}
          accessibilityRole="header"
        >
          The prompt behind every image
        </Text>
        <Text style={[styles.body, { color: colors.mutedForeground }]}>
          Copy and recreate the prompts behind AI images, for Gemini, ChatGPT
          and more.
        </Text>

        <View style={styles.actions}>
          <GoogleSignInButton variant="primary" onSignedIn={close} />
          {/* Said up front, so the sign in at the first Copy is no surprise. */}
          <Text
            style={[styles.small, styles.hint, { color: colors.mutedForeground }]}
          >
            Sign in to copy prompts
          </Text>
          <Pressable
            onPress={close}
            style={({ pressed }) => [
              styles.guest,
              { opacity: pressed ? 0.6 : 1 },
            ]}
            accessibilityRole="button"
          >
            <Text
              style={[styles.guestLabel, { color: colors.foreground }]}
              maxFontSizeMultiplier={MaxFontScale.control}
            >
              Continue as guest
            </Text>
          </Pressable>
        </View>

        <Text style={[styles.small, { color: colors.mutedForeground }]}>
          By continuing you agree to the {link("terms of use", TERMS_URL)} and{" "}
          {link("community guidelines", GUIDELINES_URL)}. See the{" "}
          {link("privacy policy", PRIVACY_URL)}.
        </Text>
      </ScrollView>
    </Animated.View>
  );
}

/**
 * One column of the wall, moving endlessly. The pictures are drawn twice, one
 * set after the other, and the column slides by exactly one set before
 * starting over, so the loop has no visible seam. Still for anyone who turned
 * animations off on their phone.
 */
function DriftingColumn({
  images,
  direction,
  duration,
}: {
  images: string[];
  direction: "up" | "down";
  duration: number;
}) {
  const colors = useTheme();
  const { width } = useWindowDimensions();
  const reduceMotion = useReducedMotion();

  const tileWidth = (width - GAP * (COLUMNS + 1)) / COLUMNS;
  const setHeight = PER_COLUMN * (tileWidth * (4 / 3) + GAP);
  const [start, end] = direction === "up" ? [0, -setHeight] : [-setHeight, 0];

  const offset = useSharedValue(start);
  useEffect(() => {
    offset.value = start;
    if (reduceMotion) return;
    offset.value = withRepeat(
      withTiming(end, { duration, easing: Easing.linear }),
      -1,
      false,
    );
    return () => cancelAnimation(offset);
  }, [offset, start, end, duration, reduceMotion]);

  const moving = useAnimatedStyle(() => ({
    transform: [{ translateY: offset.value }],
  }));

  // Grey tiles stand in until the pictures arrive, so the wall never looks empty.
  const slots = Array.from({ length: PER_COLUMN }, (_, row) => images[row]);

  return (
    <Animated.View style={[styles.column, moving]}>
      {[...slots, ...slots].map((uri, index) =>
        uri ? (
          <PromptImage
            key={index}
            imageUrl={uri}
            style={[styles.tile, { backgroundColor: colors.secondary }]}
            contentFit="cover"
            transition={Duration.base}
          />
        ) : (
          <Image key={index} style={[styles.tile, { backgroundColor: colors.secondary }]} />
        ),
      )}
    </Animated.View>
  );
}

/** The wall melting into the page, in steps fine enough to read as a gradient. */
function Fade({ color }: { color: string }) {
  return (
    <View style={styles.fade} pointerEvents="none">
      {Array.from({ length: FADE_STEPS }, (_, step) => (
        <View
          key={step}
          style={{
            flex: 1,
            // Theme colours are written hsl(h, s%, l%).
            backgroundColor: color
              .replace("hsl(", "hsla(")
              .replace(")", `, ${(step + 1) / FADE_STEPS})`),
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    zIndex: 10,
  },
  wall: {
    flex: 1,
    overflow: "hidden",
  },
  columns: {
    flexDirection: "row",
    gap: GAP,
    paddingHorizontal: GAP,
  },
  column: {
    flex: 1,
    gap: GAP,
  },
  tile: {
    aspectRatio: 3 / 4,
    borderRadius: Radius.card,
  },
  fade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "55%",
  },
  contentScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  content: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    marginLeft: -Spacing.sm,
  },
  logo: {
    width: 44,
    height: 44,
  },
  wordmark: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.lg,
    letterSpacing: 3,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.8,
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
    lineHeight: 22,
  },
  actions: {
    marginTop: Spacing.base,
    gap: Spacing.xs,
  },
  guest: {
    minHeight: TouchTarget + Spacing.xs,
    alignItems: "center",
    justifyContent: "center",
  },
  guestLabel: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.base,
  },
  small: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
    lineHeight: 19,
    textAlign: "center",
  },
  link: {
    textDecorationLine: "underline",
  },
  hint: {
    marginTop: Spacing.xs,
  },
});
