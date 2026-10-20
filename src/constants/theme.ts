/**
 * Paro design tokens, copied from the web app's src/index.css.
 *
 * Values are kept as hsl() strings so they read the same in both repos and can
 * be diffed against web when it changes. React Native parses hsl() fine.
 *
 * Two things to know before using these:
 *
 * 1. `primary` flips meaning between themes. Charcoal on light, gold on dark.
 *    Never assume it is a neutral.
 * 2. `mutedForeground` is about 4.6:1 on the dark background and 4.8:1 on
 *    the light one, so it passes AA for body text but not for small text.
 *    Do not use it below 13pt, which
 *    means FontSize.sm is the smallest size for grey text. FontSize.xs is only
 *    for the tab bar labels, which sit next to an icon.
 */

import { Platform } from 'react-native';

export const Colors = {
  light: {
    background: 'hsl(40, 33%, 98%)',
    foreground: 'hsl(220, 10%, 18%)',
    card: 'hsl(40, 25%, 97%)',
    cardForeground: 'hsl(220, 10%, 18%)',
    primary: 'hsl(220, 10%, 18%)',
    primaryForeground: 'hsl(40, 33%, 98%)',
    secondary: 'hsl(35, 15%, 93%)',
    secondaryForeground: 'hsl(220, 10%, 25%)',
    muted: 'hsl(35, 12%, 92%)',
    // Darker than web's 50%, which is about 4.0:1 on this background and
    // under AA for the 13pt hints and meta text. 44% is about 4.8:1.
    mutedForeground: 'hsl(220, 8%, 44%)',
    accent: 'hsl(38, 35%, 78%)',
    accentForeground: 'hsl(220, 10%, 18%)',
    gold: 'hsl(38, 45%, 72%)',
    // Gold as text or an icon on the page. The gold above is a fill colour:
    // as text on the light background it is about 1.7:1 and barely visible.
    goldInk: 'hsl(38, 60%, 32%)',
    goldLight: 'hsl(38, 40%, 85%)',
    // Darker than web's, so white on a red button passes AA (about 6:1).
    destructive: 'hsl(0, 55%, 46%)',
    success: 'hsl(142, 72%, 29%)',
    border: 'hsl(35, 20%, 88%)',
    input: 'hsl(35, 20%, 88%)',
    ring: 'hsl(38, 35%, 70%)',
  },
  dark: {
    background: 'hsl(220, 15%, 6%)',
    foreground: 'hsl(38, 45%, 85%)',
    card: 'hsl(220, 15%, 8%)',
    cardForeground: 'hsl(38, 45%, 85%)',
    primary: 'hsl(38, 50%, 65%)',
    primaryForeground: 'hsl(220, 15%, 6%)',
    secondary: 'hsl(220, 12%, 12%)',
    secondaryForeground: 'hsl(38, 40%, 80%)',
    muted: 'hsl(220, 12%, 15%)',
    mutedForeground: 'hsl(38, 25%, 55%)',
    accent: 'hsl(38, 45%, 50%)',
    accentForeground: 'hsl(220, 15%, 6%)',
    gold: 'hsl(38, 55%, 60%)',
    goldInk: 'hsl(38, 55%, 60%)',
    goldLight: 'hsl(38, 40%, 40%)',
    destructive: 'hsl(0, 50%, 45%)',
    success: 'hsl(142, 65%, 34%)',
    // Web #148: dividers stay quiet (about 1.6:1, allowed for things that only
    // separate), while control outlines use `input` at about 3.1:1, because a
    // button or field has to be findable.
    border: 'hsl(220, 12%, 22%)',
    input: 'hsl(220, 12%, 40%)',
    ring: 'hsl(38, 50%, 55%)',
  },
} as const;

export type ThemeName = keyof typeof Colors;
export type Theme = (typeof Colors)[ThemeName];
export type ThemeColor = keyof Theme;

/**
 * Playfair Display for headings, Inter for everything else. Loaded with
 * expo-font in the root layout; these are the family names it registers.
 */
export const Fonts = {
  serif: 'PlayfairDisplay_400Regular',
  serifMedium: 'PlayfairDisplay_500Medium',
  sans: 'Inter_400Regular',
  sansMedium: 'Inter_500Medium',
  sansSemibold: 'Inter_600SemiBold',
  mono: Platform.select({ ios: 'Menlo', default: 'monospace' }),
} as const;

/**
 * Web uses --radius: 0.25rem. The tight corner is a lot of the editorial feel.
 * Feed images are the exception: web rounds them with rounded-xl, so `card`.
 */
export const Radius = {
  none: 0,
  sm: 2,
  base: 4,
  card: 12,
  pill: 999,
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

/** Type scale. Web uses clamp(); on a phone we take the low end of each. */
export const FontSize = {
  xs: 11,
  sm: 13,
  base: 15,
  md: 17,
  lg: 20,
  xl: 24,
  xxl: 28,
} as const;

/** Web is on 180ms to 250ms now. Same here. */
export const Duration = {
  fast: 180,
  base: 250,
} as const;

/**
 * How far text may grow with the phone's font size setting (Android "Font
 * size", iOS "Larger Text"). The app must work at 200%, so body text, titles
 * and forms scale freely. Only text in a fixed shape is capped, so it grows
 * but cannot burst out of its box:
 *
 * - `tight`: one line inside a small, fixed shape. Card counts, the creator
 *   line, tool badges, the feed's sort options
 * - `control`: a label inside a button or chip
 */
export const MaxFontScale = {
  tight: 1.3,
  control: 1.5,
} as const;

/** Minimum touch target. No exceptions, use hit slop where the visual is smaller. */
export const TouchTarget = 44;
