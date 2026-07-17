import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { MemberList } from '../../features/members/MemberList';
import { MaterialIcons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppTheme } from '../../constants/theme';

export default function MembersScreen() {
  const { colors, gradients, radius } = useAppTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <LinearGradient
        colors={gradients.hero as unknown as [string, string, ...string[]]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
        style={styles.header}
      >
        <SafeAreaView edges={['top']} style={styles.headerInner}>
          <View>
            <Text style={styles.headerSub}>GymFlow</Text>
            <Text style={styles.headerTitle}>Members</Text>
          </View>
          <View style={styles.headerBadge}>
            <MaterialIcons name="people" size={20} color="#818CF8" />
          </View>
        </SafeAreaView>
      </LinearGradient>

      {/* Member List */}
      <MemberList />

      {/* FAB */}
      <Link href="/add-member" asChild>
        <TouchableOpacity style={[styles.fab, { shadowColor: colors.primary, borderRadius: radius.xxl + 4 }]} activeOpacity={0.85}>
          <LinearGradient colors={gradients.primaryButton as unknown as [string, string, ...string[]]} style={[styles.fabGradient, { borderRadius: radius.xxl + 4 }]}>
            <MaterialIcons name="add" size={28} color="#FFFFFF" />
          </LinearGradient>
        </TouchableOpacity>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingBottom: 20 },
  headerInner: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 8 },
  headerSub: { color: 'rgba(255,255,255,0.65)', fontSize: 12, fontWeight: '500' },
  headerTitle: { color: '#FFFFFF', fontSize: 28, fontWeight: '900' },
  headerBadge: { backgroundColor: 'rgba(255,255,255,0.15)', width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  fab: { position: 'absolute', bottom: 90, right: 20, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.5, shadowRadius: 12, elevation: 10 },
  fabGradient: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
});
