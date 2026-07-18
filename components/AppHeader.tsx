import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useAppTheme } from '../constants/theme';
import { useRouter } from 'expo-router';

type AppHeaderProps = {
  title: string;
  icon?: keyof typeof MaterialIcons.glyphMap;
  showAddButton?: boolean;
  addRoute?: string;
  addButtonLabel?: string;
};

export function AppHeader({ title, icon = 'dashboard', showAddButton = false, addRoute, addButtonLabel = 'Add' }: AppHeaderProps) {
  const { colors, radius, spacing } = useAppTheme();
  const router = useRouter();

  return (
    <View style={[styles.header, { backgroundColor: colors.surfaceContainerLow }]}>
      <SafeAreaView edges={['top']} style={styles.headerInner}>
        <View style={styles.headerLeft}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>{title}</Text>
        </View>
        <View style={styles.headerRight}>
          {showAddButton && addRoute && (
            <TouchableOpacity
              onPress={() => router.push(addRoute as any)}
              style={[styles.addButton, { backgroundColor: colors.primary, borderRadius: radius.xl }]}
              activeOpacity={0.8}
            >
              <MaterialIcons name="add" size={18} color="#000" />
              <Text style={[styles.addButtonText, { color: '#000' }]}>{addButtonLabel}</Text>
            </TouchableOpacity>
          )}
          <View style={[styles.iconBadge, { backgroundColor: `${colors.primary}20` }]}>
            <MaterialIcons name={icon} size={24} color={colors.primary} />
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingBottom: 16,
    paddingTop: 8,
  },
  headerInner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  headerLeft: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  addButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
