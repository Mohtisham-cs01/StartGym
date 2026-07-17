/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import { Platform, useColorScheme } from 'react-native';

// ---------------------------------------------------------------------------
// GymFlow design tokens — single source of truth for colors/spacing/radius/
// shadows used across the app. Import `useAppTheme()` in screens/components
// instead of hardcoding hex colors or repeating `isDark ? a : b` ternaries.
// ---------------------------------------------------------------------------

export const palette = {
  indigo50: '#EEF2FF',
  indigo400: '#818CF8',
  indigo500: '#4F46E5',
  indigo600: '#4338CA',
  violet500: '#7C3AED',
  purple500: '#A855F7',

  emerald300: '#6EE7B7',
  emerald400: '#34D399',
  emerald500: '#10B981',
  emerald600: '#059669',
  emerald950: '#064E3B',

  amber300: '#FCD34D',
  amber400: '#FBBF24',
  amber500: '#F59E0B',
  amber600: '#D97706',
  amber950: '#451A03',

  red300: '#FCA5A5',
  red500: '#EF4444',
  red600: '#DC2626',

  cyan300: '#67E8F9',
  cyan500: '#0891B2',
  cyan950: '#164E63',

  slate50: '#F9FAFB',
  slate100: '#F3F4F6',
  slate200: '#E5E7EB',
  slate400: '#9CA3AF',
  slate500: '#6B7280',
  slate700: '#374151',
  slate900: '#111827',

  night900: '#0F0F1A',
  night800: '#1A1A2E',
  white: '#FFFFFF',
};

const lightColors = {
  background: palette.slate100,
  surface: palette.white,
  surfaceAlt: palette.slate50,
  card: palette.white,
  border: palette.slate200,
  text: palette.slate900,
  textSecondary: palette.slate500,
  textMuted: palette.slate400,
  primary: palette.indigo500,
  primaryMuted: palette.indigo50,
  success: palette.emerald600,
  successBg: '#ECFDF5',
  successMuted: palette.emerald400,
  warning: palette.amber600,
  warningBg: '#FFFBEB',
  warningMuted: palette.amber400,
  danger: palette.red500,
  dangerBg: '#FEE2E2',
  info: palette.cyan500,
  infoBg: '#ECFEFF',
};

const darkColors = {
  background: palette.night900,
  surface: palette.night800,
  surfaceAlt: '#15152A',
  card: palette.night800,
  border: palette.slate700,
  text: palette.slate50,
  textSecondary: palette.slate400,
  textMuted: palette.slate500,
  primary: palette.indigo400,
  primaryMuted: '#1E1B4B',
  success: palette.emerald400,
  successBg: palette.emerald950,
  successMuted: palette.emerald300,
  warning: palette.amber300,
  warningBg: palette.amber950,
  warningMuted: palette.amber300,
  danger: palette.red500,
  dangerBg: 'rgba(239,68,68,0.15)',
  info: palette.cyan300,
  infoBg: palette.cyan950,
};

export const gradients = {
  hero: [palette.indigo500, palette.violet500, palette.purple500] as const,
  primaryButton: [palette.indigo400, palette.indigo500] as const,
  avatar: [palette.indigo400, palette.indigo500] as const,
};

export const radius = { sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, pill: 999 };

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };

export function shadow(color: string, opacity = 0.08, elevation = 3) {
  return {
    shadowColor: color,
    shadowOffset: { width: 0, height: elevation > 4 ? 8 : 2 },
    shadowOpacity: opacity,
    shadowRadius: elevation > 4 ? 16 : 8,
    elevation,
  };
}

export type AppTheme = {
  isDark: boolean;
  colors: typeof lightColors;
  gradients: typeof gradients;
  radius: typeof radius;
  spacing: typeof spacing;
  shadow: typeof shadow;
};

export function useAppTheme(): AppTheme {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  return {
    isDark,
    colors: isDark ? darkColors : lightColors,
    gradients,
    radius,
    spacing,
    shadow,
  };
}

// ---------------------------------------------------------------------------
// Legacy Expo-template tokens (kept for components/ui/collapsible.tsx and
// hooks/use-theme-color.ts, which are unused by the real app screens).
// ---------------------------------------------------------------------------

const tintColorLight = '#0a7ea4';
const tintColorDark = '#fff';

export const Colors = {
  light: {
    text: '#11181C',
    background: '#fff',
    tint: tintColorLight,
    icon: '#687076',
    tabIconDefault: '#687076',
    tabIconSelected: tintColorLight,
  },
  dark: {
    text: '#ECEDEE',
    background: '#151718',
    tint: tintColorDark,
    icon: '#9BA1A6',
    tabIconDefault: '#9BA1A6',
    tabIconSelected: tintColorDark,
  },
};

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});
