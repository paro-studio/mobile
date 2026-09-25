/**
 * The active palette, following the phone's light or dark setting.
 *
 * Web forces dark and ignores the system preference. On a phone that is the
 * wrong default, since the user has already made this choice at the OS level.
 * The override in Settings goes through Appearance.setColorScheme (see
 * lib/appearance.ts), so useColorScheme already reflects it here.
 */

import { useColorScheme } from 'react-native';

import { Colors, type Theme, type ThemeName } from '@/constants/theme';

export function useThemeName(): ThemeName {
  return useColorScheme() === 'dark' ? 'dark' : 'light';
}

export function useTheme(): Theme {
  return Colors[useThemeName()];
}
