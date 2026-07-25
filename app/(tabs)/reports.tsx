import { MaterialIcons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AppHeader } from '../../components/AppHeader';
import { useAppTheme } from '../../constants/theme';
import { ExpenseList } from '../../features/expenses/ExpenseList';
import { ReportsView } from '../../features/reports/ReportsView';

export default function ReportsScreen() {
  const { colors, radius, spacing, shadow } = useAppTheme();
  const [tab, setTab] = useState<'expenses' | 'reports'>('reports');

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader title="Reports" subtitle="Income, expenses, and cash flow" icon="bar-chart" />

      {/* Tab Bar - Just below header */}
      <View style={[styles.tabBar, { backgroundColor: colors.surfaceContainerLow, borderBottomColor: colors.border }]}>
        {(['reports', 'expenses'] as const).map((t) => {
          const active = tab === t;
          return (
            <TouchableOpacity
              key={t}
              onPress={() => setTab(t)}
              style={[styles.tab, { borderBottomColor: active ? colors.primary : 'transparent' }]}
            >
              <MaterialIcons 
                name={t === 'reports' ? 'bar-chart' : 'receipt-long'} 
                size={20} 
                color={active ? colors.primary : colors.textSecondary} 
              />
              <Text style={[styles.tabText, { color: active ? colors.primary : colors.textSecondary }]}>
                {t === 'reports' ? 'Reports' : 'Expenses'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {tab === 'reports' ? <ReportsView /> : <ExpenseList />}

      {tab === 'expenses' && (
        <View style={[styles.fab, { backgroundColor: colors.primary, shadowColor: colors.primary }]}>
          <Link href="/add-expense" asChild>
            <TouchableOpacity
              style={{ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}
              activeOpacity={0.85}
            >
              <MaterialIcons name="add" size={28} color="#000000" />
            </TouchableOpacity>
          </Link>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    paddingHorizontal: 20,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderBottomWidth: 3,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '700',
  },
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
