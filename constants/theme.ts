/**
 * LiftDesk Premium Design System — Apex Vitality
 * Neon-on-Obsidian: deep near-black glass surfaces with a volt-green accent.
 * Simulated glassmorphism (tonal solid surfaces, no real blur — React
 * Native has no backdrop-filter without a native dependency).
 */

import { Platform, useColorScheme } from "react-native";
import { useThemeStore } from "../store/themeStore";

// ---------------------------------------------------------------------------
// Apex Vitality Palette — Obsidian surfaces with a volt-green accent
// ---------------------------------------------------------------------------

export const palette = {
  // Apex Vitality Primary Volt Green
  volt300: "#DFF97A",
  volt400: "#ABD600",
  volt450: "#D5F85C",
  volt500: "#C3F400",
  volt600: "#8AC400",
  volt700: "#556D00",
  volt900: "#161E00",

  // Secondary Sage
  sage400: "#C4C9AC",
  sage500: "#8E9379",
  sage600: "#444933",

  // Tertiary Soft Peach
  peach100: "#FFDBCA",
  peach200: "#FFDCCB",
  peach300: "#FDB791",
  peach400: "#FEB791",
  peach500: "#6B3A1D",
  peach600: "#794628",

  // Surface & Depth — Obsidian
  surface: "#101415",
  surfaceDim: "#101415",
  surfaceBright: "#363A3B",
  surfaceLowest: "#0B0F10",
  surfaceLow: "#191C1E",
  surfaceContainer: "#1D2022",
  surfaceHigh: "#272A2C",
  surfaceHighest: "#323537",
  surfaceVariant: "#323537",

  // Text
  onSurface: "#E0E3E5",
  onSurfaceVariant: "#C4C9AC",
  onPrimary: "#101415",
  onSecondary: "#28332F",
  onTertiary: "#4F2509",

  // Outlines
  outline: "#8E9379",
  outlineVariant: "#2D3032",

  // Status Colors
  emerald300: "#6EE7B7",
  emerald400: "#34D399",
  emerald500: "#10B981",
  emerald950: "#064E3B",

  amber300: "#FCD34D",
  amber400: "#FBBF24",
  amber500: "#F59E0B",

  yellow300: "#FDE047",
  yellow600: "#CA8A04",

  red300: "#FCA5A5",
  red400: "#FFB4AB",
  red500: "#EF4444",
  red600: "#DC2626",
  red900: "#93000A",

  cyan300: "#67E8F9",
  cyan500: "#0891B2",

  // Extra accents — used to give each section/card its own color identity
  indigo400: "#818CF8",
  indigo500: "#6366F1",
  violet400: "#A78BFA",
  violet500: "#8B5CF6",
  pink400: "#F472B6",
  pink500: "#EC4899",
  orange400: "#FB923C",
  orange500: "#F97316",
  blue400: "#60A5FA",
  blue500: "#3B82F6",

  // Light mode support
  slate50: "#F8FAFC",
  slate100: "#F3F4F6",
  slate200: "#E5E7EB",
  slate400: "#9CA3AF",
  slate500: "#6B7280",
  slate700: "#374151",
  slate900: "#111827",

  white: "#FFFFFF",
  black: "#000000",
};

const lightColors = {
  background: palette.white,
  surface: palette.white,
  surfaceAlt: palette.slate100,
  surfaceContainer: palette.white,
  surfaceContainerLow: palette.slate50,
  surfaceContainerHigh: palette.slate100,
  surfaceContainerHighest: palette.slate200,
  card: palette.white,
  border: palette.slate200,
  borderSubtle: palette.slate100,
  text: palette.black,
  textSecondary: palette.slate700,
  textMuted: palette.slate500,
  primary: palette.volt600, // Green
  primaryContainer: palette.volt300,
  primaryMuted: palette.slate100,
  onPrimary: palette.black,
  onPrimaryContainer: palette.black,
  success: palette.volt600, // Green
  successBg: palette.white,
  successMuted: palette.volt600,
  warning: palette.red500, // Red
  warningBg: palette.white,
  warningMuted: palette.red500,
  danger: palette.red500, // Red
  dangerBg: palette.white,
  dangerMuted: palette.red500,
  overdue: palette.red500, // Red
  overdueBg: palette.white,
  info: palette.volt600,
  infoBg: palette.white,
  accentIndigo: palette.volt600,
  accentViolet: palette.volt600,
  accentPink: palette.volt600,
  accentOrange: palette.volt600,
  accentBlue: palette.volt600,
};

const darkColors = {
  background: palette.black,
  surface: palette.slate900,
  surfaceAlt: palette.surfaceLow,
  surfaceContainer: palette.black,
  surfaceContainerLow: palette.slate900,
  surfaceContainerHigh: palette.slate700,
  surfaceContainerHighest: palette.slate500,
  card: palette.black,
  border: palette.slate700,
  borderSubtle: palette.slate900,
  text: palette.white,
  textSecondary: palette.slate400,
  textMuted: palette.slate500,
  primary: palette.volt450, // Green
  primaryContainer: palette.volt700,
  primaryMuted: palette.slate900,
  onPrimary: palette.black,
  onPrimaryContainer: palette.white,
  success: palette.volt450, // Green
  successBg: palette.black,
  successMuted: palette.volt450,
  warning: palette.red400, // Red
  warningBg: palette.black,
  warningMuted: palette.red400,
  danger: palette.red400, // Red
  dangerBg: palette.black,
  dangerMuted: palette.red400,
  overdue: palette.red400, // Red
  overdueBg: palette.black,
  info: palette.volt450,
  infoBg: palette.black,
  accentIndigo: palette.volt450,
  accentViolet: palette.volt450,
  accentPink: palette.volt450,
  accentOrange: palette.volt450,
  accentBlue: palette.volt450,
};

export const gradients = {
  hero: [palette.volt700, palette.volt600, palette.sage600] as const,
  primaryButton: [palette.volt300, palette.volt450] as const,
  avatar: [palette.volt500, palette.volt600] as const,
  card: [palette.surfaceContainer, palette.surfaceHigh] as const,
};

export const radius = {
  sm: 8, // Buttons & inputs
  md: 12, // Small cards
  lg: 16, // Primary cards
  xl: 20, // Large cards
  xxl: 24, // Hero cards
  pill: 999,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 40,
  xxxl: 48,
};

export function shadow(color: string, opacity = 0.1, elevation = 3) {
  // Premium subtle shadows - tonal elevation instead of heavy shadows
  return {
    shadowColor: color,
    shadowOffset: {
      width: 0,
      height: elevation > 5 ? 10 : elevation > 3 ? 4 : 2,
    },
    shadowOpacity: opacity,
    shadowRadius: elevation > 5 ? 20 : elevation > 3 ? 12 : 8,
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
  const preference = useThemeStore((s) => s.preference);
  const isDark =
    preference === "system" ? scheme === "dark" : preference === "dark";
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

const tintColorLight = "#0a7ea4";
const tintColorDark = "#fff";

export const Colors = {
  light: {
    text: "#11181C",
    background: "#fff",
    tint: tintColorLight,
    icon: "#687076",
    tabIconDefault: "#687076",
    tabIconSelected: tintColorLight,
  },
  dark: {
    text: "#ECEDEE",
    background: "#151718",
    tint: tintColorDark,
    icon: "#9BA1A6",
    tabIconDefault: "#9BA1A6",
    tabIconSelected: tintColorDark,
  },
};

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: "system-ui",
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: "ui-serif",
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: "ui-rounded",
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: "ui-monospace",
  },
  default: {
    sans: "normal",
    serif: "serif",
    rounded: "normal",
    mono: "monospace",
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded:
      "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});
