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
  const { colors, spacing } = useAppTheme();
  const [pinEnabled, setPinEnabled] = useState<boolean | null>(null);
  const [locked, setLocked] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const appState = useRef(AppState.currentState);

  useEffect(() => {
    if (!lockedUntil) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [lockedUntil]);

  const lockoutSecondsLeft = lockedUntil ? Math.max(0, Math.ceil((lockedUntil - now) / 1000)) : 0;
  const isLockedOut = lockoutSecondsLeft > 0;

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
    const result = await verifyPin(pin);
    if (result.success) {
      setLocked(false);
      setPin('');
      setError('');
      setLockedUntil(null);
      return;
    }
    setPin('');
    if (result.lockedUntil) {
      setLockedUntil(result.lockedUntil);
      setError('Too many attempts. Try again later.');
    } else {
      setError(
        result.attemptsRemaining != null
          ? `Incorrect PIN — ${result.attemptsRemaining} attempt${result.attemptsRemaining === 1 ? '' : 's'} left`
          : 'Incorrect PIN'
      );
    }
  };

  if (pinEnabled === null) return null;
  if (!locked) return <>{children}</>;

  return (
    <View style={[styles.overlay, { backgroundColor: colors.background }]}>
      <MaterialIcons name="lock" size={48} color={colors.primary} style={{ marginBottom: spacing.lg }} />
      <Text style={{ fontSize: 20, fontWeight: '800', color: colors.text, marginBottom: spacing.md }}>LiftDesk Locked</Text>
      <View style={{ width: '80%' }}>
        <Input
          placeholder="Enter PIN"
          keyboardType="numeric"
          secureTextEntry
          value={pin}
          onChangeText={setPin}
          error={isLockedOut ? `Locked — try again in ${lockoutSecondsLeft}s` : error}
          maxLength={8}
          editable={!isLockedOut}
        />
        <Button title={isLockedOut ? `Locked (${lockoutSecondsLeft}s)` : 'Unlock'} onPress={submitPin} disabled={isLockedOut} />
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
