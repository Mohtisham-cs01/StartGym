import { View, Text, ScrollView, StyleSheet, useColorScheme } from 'react-native';
import { SettingsForm } from '../../features/settings/SettingsForm';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';

export default function SettingsScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  return (
    <ScrollView style={[styles.container, { backgroundColor: isDark ? '#0F0F1A' : '#F3F4F6' }]}>
      {/* Header */}
      <LinearGradient colors={['#374151', '#1F2937']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.header}>
        <SafeAreaView edges={['top']}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.headerSub}>GymFlow</Text>
              <Text style={styles.headerTitle}>Settings</Text>
            </View>
            <View style={styles.headerIcon}>
              <MaterialIcons name="settings" size={22} color="#9CA3AF" />
            </View>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <View style={[styles.card, { backgroundColor: isDark ? '#1A1A2E' : '#FFFFFF' }]}>
        <SettingsForm />
      </View>

      <Text style={[styles.version, { color: isDark ? '#374151' : '#D1D5DB' }]}>GymFlow v1.0.0</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 24 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8 },
  headerSub: { color: 'rgba(255,255,255,0.5)', fontSize: 12, fontWeight: '500' },
  headerTitle: { color: '#FFFFFF', fontSize: 28, fontWeight: '900' },
  headerIcon: { backgroundColor: 'rgba(255,255,255,0.1)', width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  card: { margin: 16, borderRadius: 20, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 3 },
  version: { textAlign: 'center', fontSize: 12, marginBottom: 100, marginTop: 8 },
});
