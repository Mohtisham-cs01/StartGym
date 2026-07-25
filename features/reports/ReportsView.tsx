import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { db, subscribeToRefresh } from '../../db/client';
import { members, payments, expenses, freezes } from '../../db/schema';
import { MaterialIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useAppTheme } from '../../constants/theme';
import { formatMoney, todayStr } from '../../utils/feeCalculations';
import { useSettings } from '../../hooks/useSettings';

export function ReportsView() {
  const { colors, spacing, shadow } = useAppTheme();
  const { currency } = useSettings();

  const [membersData, setMembersData] = useState<any[]>([]);
  const [freezesData, setFreezesData] = useState<any[]>([]);
  const [paymentsData, setPaymentsData] = useState<any[]>([]);
  const [expensesData, setExpensesData] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [m, fz, p, e] = await Promise.all([
        db.select().from(members),
        db.select().from(freezes),
        db.select().from(payments),
        db.select().from(expenses),
      ]);
      setMembersData(m);
      setFreezesData(fz);
      setPaymentsData(p);
      setExpensesData(e);
    } catch (err) {
      console.error(err);
    } finally {
      setLoaded(true);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchData(); }, [fetchData]));

  useEffect(() => {
    const unsubscribe = subscribeToRefresh(() => { fetchData(); });
    return unsubscribe;
  }, [fetchData]);

  const today = todayStr();

  const stats = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    const sevenDaysAgoStr = sevenDaysAgo.toISOString().split('T')[0];

    const inMonth = (dateStr: string) => {
      const d = new Date(dateStr);
      return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    };

    const monthlyIncome = paymentsData.filter((p) => inMonth(p.paymentDate)).reduce((s, p) => s + p.amount, 0);
    const monthlyExpenses = expensesData.filter((e) => inMonth(e.date)).reduce((s, e) => s + e.amount, 0);
    const collectedFees = paymentsData.filter((p) => inMonth(p.paymentDate)).length;
    const newMembers = membersData.filter((m) => inMonth(m.joinDate)).length;
    const inactiveMembers = membersData.filter((m) => !m.isArchived && m.status === 'inactive').length;

    const activeFreezeIds = new Set(freezesData.filter((f) => f.startDate <= today && f.endDate >= today).map((f) => f.memberId));
    const overdueMembers = membersData.filter(
      (m) => !m.isArchived && m.status === 'active' && !activeFreezeIds.has(m.id) && m.dueDate < today
    ).length;

    const pendingBalance = membersData.reduce((s, m) => s + (m.creditBalance < 0 ? -m.creditBalance : 0), 0);

    const sumIncome = (from: string, to: string) => paymentsData.filter((p) => p.paymentDate >= from && p.paymentDate <= to).reduce((s, p) => s + p.amount, 0);
    const sumExpenses = (from: string, to: string) => expensesData.filter((e) => e.date >= from && e.date <= to).reduce((s, e) => s + e.amount, 0);

    const cashFlow = {
      today: sumIncome(today, today) - sumExpenses(today, today),
      week: sumIncome(sevenDaysAgoStr, today) - sumExpenses(sevenDaysAgoStr, today),
      month: monthlyIncome - monthlyExpenses,
    };

    return {
      monthlyIncome,
      monthlyExpenses,
      profit: monthlyIncome - monthlyExpenses,
      pendingBalance,
      newMembers,
      inactiveMembers,
      collectedFees,
      overdueMembers,
      cashFlow,
    };
  }, [membersData, freezesData, paymentsData, expensesData, today]);

  const StatTile = ({ icon, label, value, color }: { icon: any; label: string; value: string; color: string }) => (
    <View style={[styles.tile, { backgroundColor: colors.surfaceContainerLow, borderLeftColor: color, borderLeftWidth: 4 }, shadow('#000', 0.06, 2)]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={[styles.tileLabel, { color: colors.textSecondary }]}>{label}</Text>
        <MaterialIcons name={icon} size={18} color={color} />
      </View>
      <Text style={[styles.tileValue, { color: colors.text }]} numberOfLines={1}>{value}</Text>
    </View>
  );

  if (!loaded) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: spacing.xl, paddingBottom: 120 }}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>This Month</Text>
      <View style={styles.grid}>
        <StatTile icon="trending-up" label="Income" value={formatMoney(stats.monthlyIncome, currency)} color={colors.primary} />
        <StatTile icon="trending-down" label="Expenses" value={formatMoney(stats.monthlyExpenses, currency)} color={colors.danger} />
        <StatTile icon="account-balance" label="Profit" value={formatMoney(stats.profit, currency)} color={colors.primary} />
        <StatTile icon="account-balance-wallet" label="Pending Balance" value={formatMoney(stats.pendingBalance, currency)} color={colors.warning} />
        <StatTile icon="person-add" label="New Members" value={String(stats.newMembers)} color={colors.primary} />
        <StatTile icon="person-off" label="Inactive Members" value={String(stats.inactiveMembers)} color={colors.textMuted} />
        <StatTile icon="receipt-long" label="Collected Fees" value={String(stats.collectedFees)} color={colors.primary} />
        <StatTile icon="error" label="Overdue Members" value={String(stats.overdueMembers)} color={colors.danger} />
      </View>

      <Text style={[styles.sectionTitle, { color: colors.text, marginTop: spacing.xl }]}>Cash Flow</Text>
      <View style={styles.grid}>
        <StatTile icon="today" label="Today" value={formatMoney(stats.cashFlow.today, currency)} color={colors.primary} />
        <StatTile icon="date-range" label="This Week" value={formatMoney(stats.cashFlow.week, currency)} color={colors.primary} />
        <StatTile icon="calendar-month" label="This Month" value={formatMoney(stats.cashFlow.month, currency)} color={colors.primary} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 18, fontWeight: '800', marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { width: '47%', borderRadius: 20, padding: 16 },
  tileLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase' },
  tileValue: { fontSize: 18, fontWeight: '800', marginTop: 8 },
});
