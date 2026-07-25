import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { desc } from 'drizzle-orm';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAppTheme } from '../../constants/theme';
import { db, subscribeToRefresh } from '../../db/client';
import { expenseCategories, expenses } from '../../db/schema';

const PALETTE = ['#F59E0B', '#3B82F6', '#8B5CF6', '#EC4899', '#10B981', '#EF4444', '#06B6D4', '#F97316'];

function colorForCategory(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return PALETTE[Math.abs(hash) % PALETTE.length];
}

export function ExpenseList() {
  const router = useRouter();
  const { colors, radius, spacing, shadow } = useAppTheme();

  const [expensesData, setExpensesData] = useState<any[]>([]);
  const [categoriesData, setCategoriesData] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const e = await db.select().from(expenses).orderBy(desc(expenses.date));
      const c = await db.select().from(expenseCategories);
      setExpensesData(e);
      setCategoriesData(c);
    } catch (err) {
      console.error(err);
    } finally {
      setLoaded(true);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchData(); }, [fetchData]));

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  useEffect(() => {
    const unsubscribe = subscribeToRefresh(() => { fetchData(); });
    return unsubscribe;
  }, [fetchData]);

  const categoriesMap = useMemo(() => {
    const map: Record<number, string> = {};
    categoriesData?.forEach((c) => { map[c.id] = c.name; });
    return map;
  }, [categoriesData]);

  if (!loaded) {
    return (
      <View style={styles.empty}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!expensesData || expensesData.length === 0) {
    return (
      <View style={styles.empty}>
        <View style={[styles.emptyIconWrap, { backgroundColor: colors.primaryMuted }]}>
          <Text style={{ fontSize: 40 }}>🧾</Text>
        </View>
        <Text style={[styles.emptyTitle, { color: colors.text }]}>No expenses yet</Text>
        <Text style={[styles.emptySub, { color: colors.textMuted }]}>Tap &quot;Add Expense&quot; to log your first expense.</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={expensesData}
      keyExtractor={(item) => item.id.toString()}
      contentContainerStyle={{ padding: spacing.xl, paddingBottom: 120 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} tintColor={colors.primary} />
      }
      renderItem={({ item }) => {
        const catName = categoriesMap[item.categoryId] || 'Misc';
        const dotColor = colorForCategory(catName);
        return (
          <TouchableOpacity
            onPress={() => router.push(`/edit-expense?id=${item.id}`)}
            style={[
              styles.expenseCard,
              { backgroundColor: colors.surfaceContainerLow, borderRadius: radius.xxl, marginBottom: spacing.md, padding: spacing.lg, gap: spacing.md, borderWidth: 1, borderColor: colors.border, borderLeftWidth: 4, borderLeftColor: dotColor },
              shadow('#000', 0.08, 2),
            ]}
            activeOpacity={0.7}
          >
            <View style={[styles.expenseDot, { backgroundColor: `${dotColor}20`, borderRadius: radius.md }]}>
              <MaterialIcons name="receipt-long" size={20} color={colors.primary} />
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
              <MaterialIcons name="chevron-right" size={16} color={colors.primary} />
            </View>
          </TouchableOpacity>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80 },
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
