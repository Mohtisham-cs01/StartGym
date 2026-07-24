import { View, Text, Switch, TouchableOpacity, Alert, StyleSheet } from 'react-native';
import { useEffect, useState } from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import { useAppTheme } from '../../constants/theme';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { db } from '../../db/client';
import { settings } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { hasPin, setPin, removePin, isBiometricAvailable } from '../security/lockStore';

export function AppLockSettings() {
  const { colors, radius, spacing } = useAppTheme();
  const [pinEnabled, setPinEnabled] = useState(false);
  const [settingsId, setSettingsId] = useState<number | null>(null);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const [pin, setPinInput] = useState('');
  const [confirmPin, setConfirmPin] = useState('');

  useEffect(() => {
    (async () => {
      const rows = await db.select().from(settings).limit(1);
      if (rows[0]) {
        setSettingsId(rows[0].id);
        setPinEnabled(rows[0].pinEnabled);
      }
      setBiometricAvailable(await isBiometricAvailable());
    })();
  }, []);

  const persistPinEnabled = async (value: boolean) => {
    if (!settingsId) return;
    await db.update(settings).set({ pinEnabled: value }).where(eq(settings.id, settingsId));
    setPinEnabled(value);
  };

  const onToggle = async (value: boolean) => {
    if (value) {
      setShowSetup(true);
    } else {
      Alert.alert('Disable App Lock', 'Remove the PIN and turn off app lock?', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disable', style: 'destructive', onPress: async () => {
            await removePin();
            await persistPinEnabled(false);
          },
        },
      ]);
    }
  };

  const saveNewPin = async () => {
    if (pin.length < 4) {
      Alert.alert('PIN too short', 'Use at least 4 digits.');
      return;
    }
    if (pin !== confirmPin) {
      Alert.alert('PIN mismatch', 'The PINs you entered do not match.');
      return;
    }
    await setPin(pin);
    await persistPinEnabled(true);
    setShowSetup(false);
    setPinInput('');
    setConfirmPin('');
  };

  return (
    <View style={{ marginBottom: spacing.xl }}>
      <View style={[styles.row, { backgroundColor: colors.surfaceAlt, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
          <MaterialIcons name="pin" size={20} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>PIN Lock</Text>
            <Text style={{ color: colors.textMuted, fontSize: 11 }}>Require a PIN to open the app</Text>
          </View>
        </View>
        <Switch value={pinEnabled} onValueChange={onToggle} trackColor={{ true: colors.primary }} />
      </View>

      {biometricAvailable && pinEnabled && (
        <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 8, marginLeft: 4 }}>
          Fingerprint/Face unlock will also be offered automatically as a shortcut.
        </Text>
      )}

      {showSetup && (
        <View style={[styles.setupCard, { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, marginTop: spacing.md, padding: spacing.lg }]}>
          <Text style={{ color: colors.text, fontWeight: '700', marginBottom: spacing.md }}>Set a PIN</Text>
          <Input label="New PIN" placeholder="****" keyboardType="numeric" secureTextEntry value={pin} onChangeText={setPinInput} maxLength={8} />
          <Input label="Confirm PIN" placeholder="****" keyboardType="numeric" secureTextEntry value={confirmPin} onChangeText={setConfirmPin} maxLength={8} />
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <Button title="Cancel" variant="secondary" onPress={() => setShowSetup(false)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Save PIN" onPress={saveNewPin} />
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', padding: 14, justifyContent: 'space-between' },
  setupCard: {},
});
