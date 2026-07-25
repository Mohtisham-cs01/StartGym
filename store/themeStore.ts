import { create } from 'zustand';

export type ThemePreference = 'light' | 'dark' | 'system';

interface ThemeState {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
}

// Holds the user's theme preference in memory. The source of truth on disk
// is settings.theme; this store just avoids prop-drilling the value through
// every screen that calls useAppTheme(). Loaded from the DB once at app
// start (see app/_layout.tsx) and updated immediately when changed in
// Settings, ahead of the DB write, so the UI reacts instantly.
export const useThemeStore = create<ThemeState>((set) => ({
  preference: 'system',
  setPreference: (preference) => set({ preference }),
}));
