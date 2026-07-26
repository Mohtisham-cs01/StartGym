import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, Text, ActivityIndicator, StyleSheet, LogBox } from 'react-native';
import '../global.css';
import 'react-native-reanimated';
import { useEffect, useState } from 'react';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';

import { db } from '@/db/client';
import { settings } from '@/db/schema';
import migrations from '../drizzle/migrations';
import { seedDatabase } from '@/db/seed';
import { useAppTheme } from '@/constants/theme';
import { useThemeStore } from '@/store/themeStore';
import { AppLockGate } from '@/components/AppLockGate';
import { AutoBackupCheck } from '@/components/AutoBackupCheck';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { DialogProvider } from '@/features/dialogs';
// Disabled for MVP - Reserved for Future Version: Notification service
// import { initNotifications, resyncAllNotifications } from '@/features/notifications/NotificationService';

// Expected, already-handled condition (see GoogleAuthService.ts): when the
// @react-native-google-signin/google-signin native module isn't in the
// running binary yet (Expo Go, or a build made before it was added), Metro
// itself logs this exact message the instant the module is required —
// before our own try/catch around that require() ever gets a chance to run.
// isConnected()/getAccountInfo() already degrade gracefully (false/nulls)
// once that require() throws, so this is pure log noise, not an unhandled
// error — safe to suppress by exact message rather than hide LogBox
// entirely, so any other genuine error still surfaces normally.
LogBox.ignoreLogs([
  // Expected: native RNGoogleSignin module not in Expo Go binary — degrades gracefully.
  "TurboModuleRegistry.getEnforcing(...): 'RNGoogleSignin' could not be found",
]);

export default function RootLayout() {
  return (
    <ErrorBoundary>
      <RootLayoutInner />
    </ErrorBoundary>
  );
}

function RootLayoutInner() {
  const { colors, isDark } = useAppTheme();
  const { success, error } = useMigrations(db, migrations);
  const [isSeeding, setIsSeeding] = useState(true);
  const setThemePreference = useThemeStore((s) => s.setPreference);

  useEffect(() => {
    if (success) {
      seedDatabase()
        .then(async () => {
          const rows = await db.select().from(settings).limit(1);
          if (rows[0]) setThemePreference(rows[0].theme as 'light' | 'dark' | 'system');
        })
        .finally(() => setIsSeeding(false));
    }
  }, [success, setThemePreference]);

  // Disabled for MVP - Reserved for Future Version: Notification init & resync
  // Deliberately NOT part of the seeding chain above — fire-and-forget once
  // the app is already interactive so permission dialogs never block first paint.
  // useEffect(() => {
  //   if (!success || isSeeding) return;
  //   initNotifications()
  //     .then(() => resyncAllNotifications())
  //     .catch((e) => console.error('Notification init/resync failed:', e));
  // }, [success, isSeeding]);

  if (error) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.danger, textAlign: 'center', paddingHorizontal: 24 }}>
          Migration error: {error.message}
        </Text>
      </View>
    );
  }

  if (!success || isSeeding) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={{ color: colors.textSecondary, marginTop: 12, fontSize: 14 }}>Setting up LiftDesk...</Text>
      </View>
    );
  }

  return (
    <ThemeProvider value={isDark ? DarkTheme : DefaultTheme}>
      <DialogProvider>
        <AppLockGate>
          <AutoBackupCheck />
          <Stack>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="member/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="add-member" options={{ headerShown: false, presentation: 'modal' }} />
            <Stack.Screen name="edit-member" options={{ headerShown: false, presentation: 'modal' }} />
            {/* Disabled for MVP - Reserved for Future Version */}
            {/*
            <Stack.Screen name="add-expense" options={{ headerShown: false, presentation: 'modal' }} />
            <Stack.Screen name="edit-expense" options={{ headerShown: false, presentation: 'modal' }} />
            <Stack.Screen name="freeze-member" options={{ headerShown: false, presentation: 'modal' }} />
            */}
            <Stack.Screen name="collect-fee" options={{ headerShown: false, presentation: 'modal' }} />
            <Stack.Screen name="receipt/[id]" options={{ headerShown: false }} />
            {/* Disabled for MVP - Reserved for Future Version */}
            {/*
            <Stack.Screen name="activity-log" options={{ headerShown: false }} />
            <Stack.Screen name="manage-categories" options={{ headerShown: false }} />
            */}
          </Stack>
        </AppLockGate>
      </DialogProvider>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
