import { View, Text, StyleSheet } from 'react-native';
import { useEffect, useState } from 'react';
import { useAppTheme } from '../../constants/theme';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { SettingSwitch } from '../../components/settings';
import { db } from '../../db/client';
import { settings } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { dialogService } from '../dialogs';
import { setPin, removePin, isBiometricAvailable } from '../security/lockStore';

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
      return;
    }
    const confirmed = await dialogService.confirm({
      title: 'Disable App Lock',
      message: 'Remove the PIN and turn off app lock?',
      confirmText: 'Disable',
      destructive: true,
    });
    if (!confirmed) return;
    await removePin();
    await persistPinEnabled(false);
  };

  const saveNewPin = async () => {
    if (pin.length < 4) {
      dialogService.alert({ title: 'PIN Too Short', message: 'Use at least 4 digits.' });
      return;
    }
    if (pin !== confirmPin) {
      dialogService.alert({ title: 'PIN Mismatch', message: 'The PINs you entered do not match.' });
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
      <SettingSwitch
        icon="pin"
        label="PIN Lock"
        subtitle="Require a PIN to open the app"
        value={pinEnabled}
        onValueChange={onToggle}
      />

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
  setupCard: {},
});
