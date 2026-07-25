import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter, Link } from 'expo-router';
import { useState } from 'react';
import { useAppTheme } from '../../constants/theme';
import { AppHeader } from '../../components/AppHeader';
import { ExpenseList } from '../../features/expenses/ExpenseList';
import { ReportsView } from '../../features/reports/ReportsView';

export default function ReportsScreen() {
  const { colors, radius, spacing, shadow } = useAppTheme();
  const [tab, setTab] = useState<'expenses' | 'reports'>('reports');
  const accent = tab === 'reports' ? colors.accentViolet : colors.accentOrange;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader title="Reports" subtitle="Income, expenses, and cash flow" icon="bar-chart" accentColor={accent} />

      <View style={{ flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.xl, marginBottom: spacing.md }}>
        {(['reports', 'expenses'] as const).map((t) => {
          const active = tab === t;
          const tabAccent = t === 'reports' ? colors.accentViolet : colors.accentOrange;
          return (
            <TouchableOpacity
              key={t}
              onPress={() => setTab(t)}
              style={{
                flex: 1, paddingVertical: 10, alignItems: 'center',
                borderRadius: radius.md,
                backgroundColor: active ? tabAccent : colors.surfaceContainerLow,
                borderWidth: active ? 0 : 1, borderColor: colors.border,
              }}
            >
              <Text style={{ fontWeight: '700', fontSize: 13, color: active ? '#000' : colors.textSecondary, textTransform: 'capitalize' }}>{t}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {tab === 'reports' ? <ReportsView /> : <ExpenseList />}

      {tab === 'expenses' && (
        <View style={[styles.fab, { backgroundColor: accent }]}>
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
