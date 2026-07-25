import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { MemberList } from '../../features/members/MemberList';
import { MaterialIcons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppTheme } from '../../constants/theme';
import { AppHeader } from '../../components/AppHeader';

export default function MembersScreen() {
  const { colors, gradients, radius, shadow } = useAppTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader title="Members" subtitle="Manage members, fees, and freezes" icon="people" accentColor={colors.accentBlue} />

      {/* Member List */}
      <MemberList />

      {/* FAB */}
      <View style={[styles.fab, { backgroundColor: colors.accentBlue }]}>
        <Link href="/add-member" asChild>
          <TouchableOpacity 
            style={{ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}
            activeOpacity={0.85}
          >
            <MaterialIcons name="person-add" size={24} color="#000000" />
          </TouchableOpacity>
        </Link>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  fab: { 
    position: 'absolute', 
    bottom: 100,
    right: 20, 
    width: 60, 
    height: 60, 
    alignItems: 'center', 
    justifyContent: 'center',
    borderRadius: 30,
    zIndex: 999999,
    elevation: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
  },
});
