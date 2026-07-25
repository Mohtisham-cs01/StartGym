import { View, StyleSheet } from 'react-native';
import { SettingsForm } from '../../features/settings/SettingsForm';
import { useAppTheme } from '../../constants/theme';
import { AppHeader } from '../../components/AppHeader';

export default function SettingsScreen() {
  const { colors } = useAppTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader title="Settings" subtitle="Gym info, security, backup & export" icon="settings" accentColor={colors.accentPink} />
      <SettingsForm />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
});
