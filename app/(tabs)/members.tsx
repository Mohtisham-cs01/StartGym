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
      <AppHeader title="Members" icon="people" />

      {/* Member List */}
      <MemberList />

      {/* FAB */}
      <Link href="/add-member" asChild>
        <TouchableOpacity 
          style={[
            styles.fab, 
            { 
              backgroundColor: colors.primary, 
              shadowColor: '#000',
              borderRadius: 28,
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.3,
              shadowRadius: 8,
              elevation: 8,
            }
          ]} 
          activeOpacity={0.85}
        >
          <MaterialIcons name="person-add" size={24} color="#000000" />
        </TouchableOpacity>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  fab: { 
    position: 'absolute', 
    bottom: Platform.OS === 'ios' ? 100 : 90, 
    right: 20, 
    width: 56, 
    height: 56, 
    alignItems: 'center', 
    justifyContent: 'center',
    zIndex: 9999,
  },
});
