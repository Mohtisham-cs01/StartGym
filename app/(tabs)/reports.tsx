import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import { db, subscribeToRefresh } from '../../db/client';
import { expenses, expenseCategories, feeRecords } from '../../db/schema';
import { desc } from 'drizzle-orm';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useEffect, useState, useCallback } from 'react';
import { useAppTheme } from '../../constants/theme';
import { AppHeader } from '../../components/AppHeader';
import { Link } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';

const CATEGORY_COLORS: Record<string, string> = {
  'Rent': '#F59E0B',
  'Electricity': '#3B82F6',
  'Equipment Purchase': '#8B5CF6',
  'Equipment Repair': '#EC4899',
  'Cleaning': '#10B981',
  'Miscellaneous': '#6B7280',
};

export default function ReportsScreen() {
  const router = useRouter();
  const { colors, radius, spacing, shadow } = useAppTheme();

  const [expensesData, setExpensesData] = useState<any[]>([]);
  const [categoriesData, setCategoriesData] = useState<any[]>([]);
  const [feesData, setFeesData] = useState<any[]>([]);

  const fetchData = useCallback(async () => {
    try {
      const e = await db.select().from(expenses).orderBy(desc(expenses.date));
      const c = await db.select().from(expenseCategories);
      const f = await db.select().from(feeRecords);
      setExpensesData(e);
      setCategoriesData(c);
      setFeesData(f);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData])
  );

  useEffect(() => {
    const unsubscribe = subscribeToRefresh(() => {
      fetchData();
    });
    return unsubscribe;
  }, [fetchData]);

  const financialSummary = useMemo(() => {
    let totalIncome = 0, totalExpenses = 0;
    if (feesData) totalIncome = feesData.filter(f => f.status === 'Paid').reduce((sum, f) => sum + f.amount, 0);
    if (expensesData) totalExpenses = expensesData.reduce((sum, e) => sum + e.amount, 0);
    return { income: totalIncome, expenses: totalExpenses, profit: totalIncome - totalExpenses };
  }, [feesData, expensesData]);

  const categoriesMap = useMemo(() => {
    const map: Record<number, string> = {};
    categoriesData?.forEach(c => { map[c.id] = c.name; });
    return map;
  }, [categoriesData]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader title="Expenses" icon="receipt-long" />

      {!expensesData || expensesData.length === 0 ? (
        <View style={styles.empty}>
          <View style={[styles.emptyIconWrap, { backgroundColor: colors.primaryMuted }]}>
            <Text style={{ fontSize: 40 }}>🧾</Text>
          </View>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>No expenses yet</Text>
          <Text style={[styles.emptySub, { color: colors.textMuted }]}>Tap "Add Expense" to log your first expense.</Text>
        </View>
      ) : (
        <FlatList
          data={expensesData}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={{ padding: spacing.xl, paddingBottom: 120 }}
          renderItem={({ item }) => {
            const catName = categoriesMap[item.categoryId] || 'Misc';
            const dotColor = CATEGORY_COLORS[catName] || '#6B7280';
            return (
              <TouchableOpacity
                onPress={() => router.push(`/edit-expense?id=${item.id}`)}
                style={[
                  styles.expenseCard,
                  { backgroundColor: colors.surfaceContainerLow, borderRadius: radius.xxl, marginBottom: spacing.md, padding: spacing.lg, gap: spacing.md },
                  shadow('#000', 0.08, 2),
                ]}
                activeOpacity={0.7}
              >
                <View style={[styles.expenseDot, { backgroundColor: `${dotColor}20`, borderRadius: radius.md }]}>
                  <MaterialIcons name="receipt-long" size={20} color={dotColor} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.expenseTitle, { color: colors.text }]}>{item.title}</Text>
                  <View style={styles.expenseMeta}>
                    <View style={[styles.categoryTag, { backgroundColor: `${dotColor}20`, borderRadius: radius.sm }]}>
                      <Text style={[styles.categoryTagText, { color: dotColor }]}>{catName}</Text>
                    </View>
                    <Text style={[styles.expenseDate, { color: colors.textMuted }]}>{item.date}</Text>
                  </View>
                </View>
                <View style={styles.expenseAmountWrap}>
                  <Text style={[styles.expenseAmount, { color: colors.danger }]}>-PKR {item.amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}</Text>
                  <MaterialIcons name="chevron-right" size={16} color={colors.border} />
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* FAB */}
      <View style={[styles.fab, { backgroundColor: colors.primary }]}>
        <Link href="/add-expense" asChild>
          <TouchableOpacity 
            style={{ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}
            activeOpacity={0.85}
          >
            <MaterialIcons name="add" size={28} color="#000000" />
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
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 80 },
  emptyIconWrap: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  emptyTitle: { fontSize: 18, fontWeight: '700', marginTop: 12 },
  emptySub: { fontSize: 13, marginTop: 6, textAlign: 'center' },
  expenseCard: { flexDirection: 'row', alignItems: 'center' },
  expenseDot: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  expenseTitle: { fontSize: 15, fontWeight: '700', marginBottom: 6 },
  expenseMeta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  categoryTag: { paddingHorizontal: 8, paddingVertical: 2 },
  categoryTagText: { fontSize: 11, fontWeight: '600' },
  expenseDate: { fontSize: 11 },
  expenseAmountWrap: { alignItems: 'flex-end', flexDirection: 'row', gap: 2 },
  expenseAmount: { fontWeight: '800', fontSize: 15 },
});
