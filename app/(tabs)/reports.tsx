import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db } from '../../db/client';
import { expenses, expenseCategories, feeRecords } from '../../db/schema';
import { desc } from 'drizzle-orm';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppTheme, palette } from '../../constants/theme';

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
  const profitGradient = isProfit
    ? [palette.emerald600, palette.emerald500, palette.emerald400]
    : [palette.red600, palette.red500, '#F87171'];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Gradient Header */}
      <LinearGradient
        colors={profitGradient as unknown as [string, string, ...string[]]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={[styles.header, shadow(isProfit ? colors.success : colors.danger, 0.35, 8)]}
      >
        <SafeAreaView edges={['top']}>
          <View style={styles.headerTopRow}>
            <View style={styles.headerIconWrap}>
              <MaterialIcons name={isProfit ? 'trending-up' : 'trending-down'} size={18} color="#FFFFFF" />
            </View>
            <Text style={styles.headerLabel}>ALL-TIME NET PROFIT</Text>
          </View>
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
              <View style={[styles.headerDot, { backgroundColor: palette.red300 }]} />
              <View>
                <Text style={styles.headerItemLabel}>Total Expenses</Text>
                <Text style={[styles.headerItemValue, { color: palette.red300 }]}>-{financialSummary.expenses.toLocaleString()}</Text>
              </View>
            </View>
          </View>
        </SafeAreaView>
      </LinearGradient>

      {/* Expense List */}
      <View style={[styles.listHeader, { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.sm }]}>
        <Text style={[styles.listTitle, { color: colors.text }]}>All Expenses</Text>
        <TouchableOpacity
          onPress={() => router.push('/add-expense')}
          style={[styles.addBtn, { backgroundColor: colors.primaryMuted, borderRadius: radius.pill }]}
          activeOpacity={0.7}
        >
          <MaterialIcons name="add" size={16} color={colors.primary} />
          <Text style={[styles.addBtnText, { color: colors.primary }]}>Add</Text>
        </TouchableOpacity>
      </View>

      {!expensesData || expensesData.length === 0 ? (
        <View style={styles.empty}>
          <View style={[styles.emptyIconWrap, { backgroundColor: colors.primaryMuted }]}>
            <Text style={{ fontSize: 40 }}>🧾</Text>
          </View>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>No expenses yet</Text>
          <Text style={[styles.emptySub, { color: colors.textMuted }]}>Tap "Add" to log your first expense.</Text>
        </View>
      ) : (
        <FlatList
          data={expensesData}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.sm, paddingBottom: 100 }}
          renderItem={({ item }) => {
            const catName = categoriesMap[item.categoryId] || 'Misc';
            const dotColor = CATEGORY_COLORS[catName] || '#6B7280';
            return (
              <TouchableOpacity
                onPress={() => router.push(`/edit-expense?id=${item.id}`)}
                style={[
                  styles.expenseCard,
                  { backgroundColor: colors.card, borderRadius: radius.lg, marginBottom: spacing.sm, padding: spacing.md, gap: spacing.md },
                  shadow('#000', 0.06, 2),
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
                  <Text style={[styles.expenseAmount, { color: colors.danger }]}>-{item.amount.toLocaleString()}</Text>
                  <MaterialIcons name="chevron-right" size={16} color={colors.border} />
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
  header: { paddingHorizontal: 20, paddingBottom: 28, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  headerTopRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  headerIconWrap: { width: 26, height: 26, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  headerLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase' },
  headerProfit: { color: '#FFFFFF', fontSize: 44, fontWeight: '900', marginBottom: 16 },
  headerRow: { flexDirection: 'row', gap: 24 },
  headerItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#A7F3D0' },
  headerItemLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 11, fontWeight: '500' },
  headerItemValue: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  listTitle: { fontSize: 18, fontWeight: '700' },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, paddingVertical: 7 },
  addBtnText: { fontWeight: '700', fontSize: 13 },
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
