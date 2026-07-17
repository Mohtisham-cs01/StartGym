import { View, Text, FlatList, TouchableOpacity, StyleSheet, useColorScheme } from 'react-native';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db } from '../../db/client';
import { expenses, expenseCategories, feeRecords } from '../../db/schema';
import { desc } from 'drizzle-orm';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';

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
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const { data: expensesData } = useLiveQuery(db.select().from(expenses).orderBy(desc(expenses.date)));
  const { data: categoriesData } = useLiveQuery(db.select().from(expenseCategories));
  const { data: feesData } = useLiveQuery(db.select().from(feeRecords));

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

  const isProfit = financialSummary.profit >= 0;

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#0F0F1A' : '#F3F4F6' }]}>
      {/* Gradient Header */}
      <LinearGradient
        colors={isProfit ? ['#059669', '#10B981', '#34D399'] : ['#DC2626', '#EF4444', '#F87171']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <SafeAreaView edges={['top']}>
          <Text style={styles.headerLabel}>ALL-TIME NET PROFIT</Text>
          <Text style={styles.headerProfit}>
            {isProfit ? '+' : ''}{financialSummary.profit.toLocaleString()}
          </Text>
          <View style={styles.headerRow}>
            <View style={styles.headerItem}>
              <View style={styles.headerDot} />
              <View>
                <Text style={styles.headerItemLabel}>Total Income</Text>
                <Text style={styles.headerItemValue}>+{financialSummary.income.toLocaleString()}</Text>
              </View>
            </View>
            <View style={[styles.headerItem, { opacity: 0.8 }]}>
              <View style={[styles.headerDot, { backgroundColor: '#FCA5A5' }]} />
              <View>
                <Text style={styles.headerItemLabel}>Total Expenses</Text>
                <Text style={[styles.headerItemValue, { color: '#FCA5A5' }]}>-{financialSummary.expenses.toLocaleString()}</Text>
              </View>
            </View>
          </View>
        </SafeAreaView>
      </LinearGradient>

      {/* Expense List */}
      <View style={styles.listHeader}>
        <Text style={[styles.listTitle, { color: isDark ? '#F9FAFB' : '#111827' }]}>All Expenses</Text>
        <TouchableOpacity onPress={() => router.push('/add-expense')} style={styles.addBtn}>
          <MaterialIcons name="add" size={16} color="#818CF8" />
          <Text style={styles.addBtnText}>Add</Text>
        </TouchableOpacity>
      </View>

      {!expensesData || expensesData.length === 0 ? (
        <View style={styles.empty}>
          <Text style={{ fontSize: 48 }}>🧾</Text>
          <Text style={[styles.emptyTitle, { color: isDark ? '#F9FAFB' : '#111827' }]}>No expenses yet</Text>
          <Text style={[styles.emptySub, { color: isDark ? '#6B7280' : '#9CA3AF' }]}>Tap "Add" to log your first expense.</Text>
        </View>
      ) : (
        <FlatList
          data={expensesData}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={{ padding: 16, paddingTop: 8, paddingBottom: 100 }}
          renderItem={({ item }) => {
            const catName = categoriesMap[item.categoryId] || 'Misc';
            const dotColor = CATEGORY_COLORS[catName] || '#6B7280';
            return (
              <TouchableOpacity
                onPress={() => router.push(`/edit-expense?id=${item.id}`)}
                style={[styles.expenseCard, { backgroundColor: isDark ? '#1A1A2E' : '#FFFFFF' }]}
                activeOpacity={0.7}
              >
                <View style={[styles.expenseDot, { backgroundColor: `${dotColor}20` }]}>
                  <MaterialIcons name="receipt-long" size={20} color={dotColor} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.expenseTitle, { color: isDark ? '#F9FAFB' : '#111827' }]}>{item.title}</Text>
                  <View style={styles.expenseMeta}>
                    <View style={[styles.categoryTag, { backgroundColor: `${dotColor}20` }]}>
                      <Text style={[styles.categoryTagText, { color: dotColor }]}>{catName}</Text>
                    </View>
                    <Text style={[styles.expenseDate, { color: isDark ? '#6B7280' : '#9CA3AF' }]}>{item.date}</Text>
                  </View>
                </View>
                <View style={styles.expenseAmountWrap}>
                  <Text style={styles.expenseAmount}>-{item.amount.toLocaleString()}</Text>
                  <MaterialIcons name="chevron-right" size={16} color={isDark ? '#374151' : '#D1D5DB'} />
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 24 },
  headerLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 4 },
  headerProfit: { color: '#FFFFFF', fontSize: 44, fontWeight: '900', marginBottom: 16 },
  headerRow: { flexDirection: 'row', gap: 24 },
  headerItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#A7F3D0' },
  headerItemLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 11, fontWeight: '500' },
  headerItemValue: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  listTitle: { fontSize: 18, fontWeight: '700' },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(129,140,248,0.12)', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20 },
  addBtnText: { color: '#818CF8', fontWeight: '700', fontSize: 13 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 80 },
  emptyTitle: { fontSize: 18, fontWeight: '700', marginTop: 12 },
  emptySub: { fontSize: 13, marginTop: 6, textAlign: 'center' },
  expenseCard: { flexDirection: 'row', alignItems: 'center', borderRadius: 16, padding: 14, marginBottom: 10, gap: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 },
  expenseDot: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  expenseTitle: { fontSize: 15, fontWeight: '700', marginBottom: 6 },
  expenseMeta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  categoryTag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  categoryTagText: { fontSize: 11, fontWeight: '600' },
  expenseDate: { fontSize: 11 },
  expenseAmountWrap: { alignItems: 'flex-end', flexDirection: 'row', gap: 2 },
  expenseAmount: { color: '#EF4444', fontWeight: '800', fontSize: 15 },
});

