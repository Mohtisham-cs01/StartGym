import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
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
  }, [success]);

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
      <AppLockGate>
        <AutoBackupCheck />
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="member/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="add-member" options={{ headerShown: false, presentation: 'modal' }} />
          <Stack.Screen name="edit-member" options={{ headerShown: false, presentation: 'modal' }} />
          <Stack.Screen name="add-expense" options={{ headerShown: false, presentation: 'modal' }} />
          <Stack.Screen name="edit-expense" options={{ headerShown: false, presentation: 'modal' }} />
          <Stack.Screen name="freeze-member" options={{ headerShown: false, presentation: 'modal' }} />
          <Stack.Screen name="collect-fee" options={{ headerShown: false, presentation: 'modal' }} />
          <Stack.Screen name="receipt/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="activity-log" options={{ headerShown: false }} />
          <Stack.Screen name="manage-categories" options={{ headerShown: false }} />
        </Stack>
      </AppLockGate>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
