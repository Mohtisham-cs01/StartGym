import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { SettingsForm } from '../../features/settings/SettingsForm';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { useAppTheme } from '../../constants/theme';
import { AppHeader } from '../../components/AppHeader';

export default function SettingsScreen() {
  const { colors, radius, shadow } = useAppTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader title="Settings" icon="settings" />
      
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.card, { backgroundColor: colors.surfaceContainerLow, borderRadius: radius.xxl, marginHorizontal: 20, marginTop: 8 }, shadow('#000', 0.08, 3)]}>
          <SettingsForm />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  card: { overflow: 'hidden', padding: 0 },
});
