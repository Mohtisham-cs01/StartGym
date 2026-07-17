import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { SettingsForm } from '../../features/settings/SettingsForm';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useAppTheme } from '../../constants/theme';

export default function SettingsScreen() {
  const { colors, gradients, radius, shadow } = useAppTheme();

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingBottom: 32 }}
    >
      {/* Hero Header */}
      <LinearGradient
        colors={gradients.hero as unknown as [string, string, ...string[]]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.header, shadow('#4F46E5', 0.35, 10)]}
      >
        <SafeAreaView edges={['top']}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.headerSub}>GymFlow</Text>
              <Text style={styles.headerTitle}>Settings</Text>
            </View>
            <View style={styles.headerIcon}>
              <MaterialIcons name="settings" size={22} color="#FFFFFF" />
            </View>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <View style={[styles.card, { backgroundColor: colors.card, borderRadius: radius.xl }, shadow('#000', 0.08, 3)]}>
        <SettingsForm />
      </View>

      <Text style={[styles.version, { color: colors.textMuted }]}>GymFlow v1.0.0</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 24 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8 },
  headerSub: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '500' },
  headerTitle: { color: '#FFFFFF', fontSize: 28, fontWeight: '900' },
  headerIcon: { backgroundColor: 'rgba(255,255,255,0.2)', width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  card: { margin: 16, marginTop: 8, overflow: 'hidden' },
  version: { textAlign: 'center', fontSize: 12, marginBottom: 24, marginTop: 8 },
});
