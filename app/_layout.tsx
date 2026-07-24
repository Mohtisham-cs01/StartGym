import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import '../global.css';
import 'react-native-reanimated';
import { useEffect } from 'react';


import { useColorScheme } from '@/hooks/use-color-scheme';
import { AppLockGate } from '@/components/AppLockGate';
import { AutoBackupCheck } from '@/components/AutoBackupCheck';

export default function RootLayout() {
  const colorScheme = useColorScheme();

  useEffect(() => {
  }, []);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AppLockGate>
        <AutoBackupCheck />
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="member/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="add-member" options={{ presentation: 'modal' }} />
          <Stack.Screen name="edit-member" options={{ presentation: 'modal' }} />
          <Stack.Screen name="add-expense" options={{ presentation: 'modal' }} />
          <Stack.Screen name="edit-expense" options={{ presentation: 'modal' }} />
          <Stack.Screen name="freeze-member" options={{ presentation: 'modal' }} />
          <Stack.Screen name="collect-fee" options={{ presentation: 'modal' }} />
          <Stack.Screen name="receipt/[id]" options={{ headerShown: false }} />
        </Stack>
      </AppLockGate>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}
