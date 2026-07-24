import { View, Text, TouchableOpacity, StyleSheet, AppState, AppStateStatus } from 'react-native';
import { useEffect, useRef, useState } from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import { useAppTheme } from '../constants/theme';
import { Input } from './Input';
import { Button } from './Button';
import { db } from '../db/client';
import { settings } from '../db/schema';
import { verifyPin, isBiometricAvailable, authenticateWithBiometrics } from '../features/security/lockStore';

export function AppLockGate({ children }: { children: React.ReactNode }) {
  const { colors, radius, spacing } = useAppTheme();
  const [pinEnabled, setPinEnabled] = useState<boolean | null>(null);
  const [locked, setLocked] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const appState = useRef(AppState.currentState);

  useEffect(() => {
    (async () => {
      const rows = await db.select().from(settings).limit(1);
      const enabled = !!rows[0]?.pinEnabled;
      setPinEnabled(enabled);
      setLocked(enabled);
      if (enabled) tryBiometric();
    })();
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next: AppStateStatus) => {
      if (appState.current.match(/active/) && next === 'background' && pinEnabled) {
        setLocked(true);
      }
      if (next === 'active' && locked) {
        tryBiometric();
      }
      appState.current = next;
    });
    return () => sub.remove();
  }, [pinEnabled, locked]);

  const tryBiometric = async () => {
    if (await isBiometricAvailable()) {
      const ok = await authenticateWithBiometrics();
      if (ok) setLocked(false);
    }
  };

  const submitPin = async () => {
    const ok = await verifyPin(pin);
    if (ok) {
      setLocked(false);
      setPin('');
      setError('');
    } else {
      setError('Incorrect PIN');
    }
  };

  if (pinEnabled === null) return null;
  if (!locked) return <>{children}</>;

  return (
    <View style={[styles.overlay, { backgroundColor: colors.background }]}>
      <MaterialIcons name="lock" size={48} color={colors.primary} style={{ marginBottom: spacing.lg }} />
      <Text style={{ fontSize: 20, fontWeight: '800', color: colors.text, marginBottom: spacing.md }}>LiftDesk Locked</Text>
      <View style={{ width: '80%' }}>
        <Input placeholder="Enter PIN" keyboardType="numeric" secureTextEntry value={pin} onChangeText={setPin} error={error} maxLength={8} />
        <Button title="Unlock" onPress={submitPin} />
        <TouchableOpacity onPress={tryBiometric} style={{ marginTop: spacing.lg, alignItems: 'center' }}>
          <Text style={{ color: colors.primary, fontWeight: '700' }}>Use Fingerprint / Face ID</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', zIndex: 9999, paddingHorizontal: 24 },
});
