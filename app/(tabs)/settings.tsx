import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { SettingsForm } from '../../features/settings/SettingsForm';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useAppTheme } from '../../constants/theme';
import { AppHeader } from '../../components/AppHeader';

export default function SettingsScreen() {
  const { colors, gradients, radius, shadow } = useAppTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader title="Settings" icon="settings" />
      
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        <View style={[styles.card, { backgroundColor: colors.surfaceContainerLow, borderRadius: radius.xxl, marginHorizontal: 20, marginTop: 8 }, shadow('#000', 0.08, 3)]}>
          <SettingsForm />
        </View>

        <Text style={[styles.version, { color: colors.textMuted }]}>GymFlow v1.0.0</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  card: { overflow: 'hidden', padding: 20 },
  version: { textAlign: 'center', fontSize: 12, marginTop: 16 },
});
