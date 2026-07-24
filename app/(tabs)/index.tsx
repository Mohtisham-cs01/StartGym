import { View, Text, ActivityIndicator, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { db, refreshDatabase, subscribeToRefresh } from '../../db/client';
import migrations from '../../drizzle/migrations';
import { useEffect, useState, useMemo, useCallback } from 'react';
import { settings, expenseCategories, members, payments, expenses, freezes } from '../../db/schema';
import { count } from 'drizzle-orm';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Dimensions, StyleSheet, Image } from 'react-native';
import { useAppTheme, spacing as AppSpacing, radius as AppRadius } from '../../constants/theme';
import { todayStr, daysBetween, formatMoney } from '../../utils/feeCalculations';

import { AppHeader } from '../../components/AppHeader';

const SCREEN_WIDTH = Dimensions.get('window').width;

export default function DashboardScreen() {
  const router = useRouter();
  const { isDark, colors, gradients, radius, spacing, shadow } = useAppTheme();
  const { success, error } = useMigrations(db, migrations);
  const [isSeeding, setIsSeeding] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [membersData, setMembersData] = useState<any[]>([]);
  const [freezesData, setFreezesData] = useState<any[]>([]);
  const [paymentsData, setPaymentsData] = useState<any[]>([]);
  const [expensesData, setExpensesData] = useState<any[]>([]);
  const [currency, setCurrency] = useState('PKR');

  const fetchData = async () => {
    try {
      const m = await db.select().from(members);
      const fz = await db.select().from(freezes);
      const p = await db.select().from(payments);
      const e = await db.select().from(expenses);
      const s = await db.select().from(settings).limit(1);
      setMembersData(m);
      setFreezesData(fz);
      setPaymentsData(p);
      setExpensesData(e);
      if (s[0]) setCurrency(s[0].currency);
    } catch (error) {
      console.error(error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      if (success && !isSeeding) {
        fetchData();
      }
    }, [success, isSeeding])
  );

  useEffect(() => {
    if (success && !isSeeding) {
      const unsubscribe = subscribeToRefresh(() => {
        fetchData();
      });
      return unsubscribe;
    }
  }, [success, isSeeding]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      refreshDatabase();
    } catch (error) {
      console.error('Refresh error:', error);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (success) {
      seedDatabase().finally(() => setIsSeeding(false));
    }
  }, [success]);

  const seedDatabase = async () => {
    try {
      const settingsCount = await db.select({ value: count() }).from(settings);
      if (settingsCount[0].value === 0) {
        await db.insert(settings).values({});
      }
      const categoriesCount = await db.select({ value: count() }).from(expenseCategories);
      if (categoriesCount[0].value === 0) {
        await db.insert(expenseCategories).values([
          { name: 'Rent / Lease' },
          { name: 'Electricity Bill' },
          { name: 'Water Bill' },
          { name: 'Gas Bill' },
          { name: 'Internet & WiFi' },
          { name: 'Equipment Purchase' },
          { name: 'Equipment Repair' },
          { name: 'Equipment Maintenance' },
          { name: 'Supplements & Products' },
          { name: 'Staff Salaries' },
          { name: 'Trainer Fees' },
          { name: 'Cleaning & Hygiene' },
          { name: 'Marketing & Ads' },
          { name: 'Software & Apps' },
          { name: 'Insurance' },
          { name: 'Miscellaneous' },
        ]);
      }
    } catch (e) { console.error('Error seeding DB:', e); }
  };

  const today = todayStr();

  const dashboardStats = useMemo(() => {
    const activeFreezeMemberIds = new Set(
      freezesData.filter((f) => f.startDate <= today && f.endDate >= today).map((f) => f.memberId)
    );

    const liveMembers = membersData.filter((m) => !m.isArchived);
    const activeMembers = liveMembers.filter((m) => m.status === 'active');

    const overdue = activeMembers
      .filter((m) => !activeFreezeMemberIds.has(m.id) && m.dueDate < today)
      .map((m) => ({ member: m, daysOverdue: daysBetween(m.dueDate, today) }))
      .sort((a, b) => b.daysOverdue - a.daysOverdue);

    const dueToday = activeMembers.filter((m) => !activeFreezeMemberIds.has(m.id) && m.dueDate === today).length;
    const weekFromNow = new Date(today);
    weekFromNow.setDate(weekFromNow.getDate() + 7);
    const weekFromNowStr = weekFromNow.toISOString().split('T')[0];
    const dueThisWeek = activeMembers.filter(
      (m) => !activeFreezeMemberIds.has(m.id) && m.dueDate >= today && m.dueDate <= weekFromNowStr
    ).length;

    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const thisMonthIncome = paymentsData
      .filter((p) => {
        const d = new Date(p.paymentDate);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
      })
      .reduce((sum, p) => sum + p.amount, 0);

    const thisMonthExpenses = expensesData
      .filter((e) => {
        const d = new Date(e.date);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
      })
      .reduce((sum, e) => sum + e.amount, 0);

    const pendingBalance = liveMembers.reduce((sum, m) => sum + (m.creditBalance < 0 ? -m.creditBalance : 0), 0);

    return {
      totalMembers: liveMembers.length,
      activeMembers: activeMembers.length,
      dueToday,
      dueThisWeek,
      thisMonthIncome,
      thisMonthExpenses,
      profit: thisMonthIncome - thisMonthExpenses,
      overdue,
      pendingBalance,
    };
  }, [membersData, freezesData, paymentsData, expensesData, today]);

  if (error) return <View style={[styles.center, { backgroundColor: colors.background }]}><Text style={{ color: colors.danger }}>Migration error: {error.message}</Text></View>;
  if (!success || isSeeding) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primaryMuted} />
        <Text style={{ color: colors.textSecondary, marginTop: spacing.md, fontSize: 14 }}>Setting up LiftDesk...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader title="Dashboard" icon="dashboard" />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 120 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} tintColor={colors.primary} />
        }
      >
        <View style={styles.welcomeSection}>
          <Text style={[styles.welcomeSubtitle, { color: colors.textMuted }]}>Welcome back. Here is your gym&apos;s performance overview.</Text>
        </View>

        {/* Bento Grid: Summary Cards */}
        <View style={styles.bentoGrid}>
          <View style={[styles.bentoCard, { backgroundColor: colors.surfaceContainerLow, borderLeftColor: colors.primary, borderLeftWidth: 4 }, shadow('#000', 0.08, 3)]}>
            <Text style={[styles.bentoLabel, { color: colors.textSecondary }]}>TOTAL MEMBERS</Text>
            <View style={styles.bentoContent}>
              <Text style={[styles.bentoValue, { color: colors.text }]}>{dashboardStats.totalMembers}</Text>
              <MaterialIcons name="people" size={40} color={colors.primary} />
            </View>
          </View>

          <View style={styles.bentoRow}>
            <View style={[styles.bentoCardSmall, { backgroundColor: colors.surfaceContainerLow, borderLeftColor: '#10B981', borderLeftWidth: 4 }, shadow('#000', 0.08, 3)]}>
              <Text style={[styles.bentoLabelSmall, { color: colors.textSecondary }]}>ACTIVE</Text>
              <View style={styles.bentoContentSmall}>
                <Text style={[styles.bentoValueSmall, { color: colors.text }]}>{dashboardStats.activeMembers}</Text>
                <MaterialIcons name="check-circle" size={28} color="#10B981" />
              </View>
            </View>

            <View style={[styles.bentoCardSmall, { backgroundColor: colors.surfaceContainerLow, borderLeftColor: colors.danger, borderLeftWidth: 4 }, shadow('#000', 0.08, 3)]}>
              <Text style={[styles.bentoLabelSmall, { color: colors.textSecondary }]}>DUE TODAY</Text>
              <View style={styles.bentoContentSmall}>
                <Text style={[styles.bentoValueSmall, { color: colors.text }]}>{dashboardStats.dueToday}</Text>
                <MaterialIcons name="event" size={28} color={colors.danger} />
              </View>
            </View>
          </View>

          <View style={styles.bentoRow}>
            <View style={[styles.bentoCardSmall, { backgroundColor: colors.surfaceContainerLow, borderLeftColor: colors.warning, borderLeftWidth: 4 }, shadow('#000', 0.08, 3)]}>
              <Text style={[styles.bentoLabelSmall, { color: colors.textSecondary }]}>DUE THIS WEEK</Text>
              <View style={styles.bentoContentSmall}>
                <Text style={[styles.bentoValueSmall, { color: colors.text }]}>{dashboardStats.dueThisWeek}</Text>
                <MaterialIcons name="date-range" size={28} color={colors.warning} />
              </View>
            </View>

            <View style={[styles.bentoCardSmall, { backgroundColor: colors.surfaceContainerLow, borderLeftColor: colors.danger, borderLeftWidth: 4 }, shadow('#000', 0.08, 3)]}>
              <Text style={[styles.bentoLabelSmall, { color: colors.textSecondary }]}>PENDING BALANCE</Text>
              <View style={styles.bentoContentSmall}>
                <Text style={[styles.bentoValueSmall, { color: colors.text }]} numberOfLines={1}>{Math.round(dashboardStats.pendingBalance)}</Text>
                <MaterialIcons name="account-balance-wallet" size={28} color={colors.danger} />
              </View>
            </View>
          </View>
        </View>

        {/* Financial Overview Section */}
        <View style={styles.financialSection}>
          <View style={styles.financialRow}>
            <View style={[styles.incomeCard, { backgroundColor: colors.primaryContainer }, shadow('#000', 0.08, 3)]}>
              <Text style={[styles.financialLabel, { color: colors.onPrimaryContainer, opacity: 0.8 }]}>THIS MONTH INCOME</Text>
              <Text style={[styles.financialValue, { color: colors.onPrimaryContainer }]}>{formatMoney(dashboardStats.thisMonthIncome, currency)}</Text>
            </View>

            <View style={{ flex: 1, gap: spacing.md }}>
              <View style={[styles.miniCard, { backgroundColor: colors.surfaceContainerLow }, shadow('#000', 0.08, 2)]}>
                <Text style={[styles.financialLabel, { color: colors.textSecondary }]}>THIS MONTH EXPENSES</Text>
                <Text style={[styles.miniValue, { color: colors.text }]}>{formatMoney(dashboardStats.thisMonthExpenses, currency)}</Text>
              </View>
              <View style={[styles.miniCard, { backgroundColor: colors.surfaceContainerHigh }, shadow('#000', 0.08, 2)]}>
                <Text style={[styles.financialLabel, { color: colors.textSecondary }]}>NET PROFIT</Text>
                <Text style={[styles.miniValue, { color: colors.primary }]}>{formatMoney(dashboardStats.profit, currency)}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Overdue Members Banner — primary source, shown immediately on open */}
        <View style={styles.remindersSection}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Overdue Members</Text>
            {dashboardStats.overdue.length > 0 && (
              <TouchableOpacity style={styles.viewAllBtn} onPress={() => router.push('/(tabs)/members')}>
                <Text style={[styles.viewAllText, { color: colors.primary }]}>View All</Text>
                <MaterialIcons name="arrow-forward" size={14} color={colors.primary} />
              </TouchableOpacity>
            )}
          </View>

          {dashboardStats.overdue.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: colors.surfaceContainerLow, borderWidth: 0, borderColor: colors.border }]}>
              <Text style={{ fontSize: 36 }}>🎉</Text>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>All caught up!</Text>
              <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>No overdue members right now.</Text>
            </View>
          ) : (
            dashboardStats.overdue.slice(0, 8).map(({ member, daysOverdue }) => (
              <View
                key={member.id}
                style={[styles.reminderCard, { backgroundColor: `${colors.danger}15`, borderColor: `${colors.danger}30`, borderWidth: 1 }, shadow('#000', 0.08, 2)]}
              >
                <TouchableOpacity
                  onPress={() => router.push(`/member/${member.id}`)}
                  style={[styles.memberAvatar, { backgroundColor: 'transparent', borderWidth: 2, borderColor: colors.danger }]}
                >
                  {member.photoUri ? (
                    <Image source={{ uri: member.photoUri }} style={styles.memberAvatarImage} />
                  ) : (
                    <Text style={[styles.avatarText, { color: colors.text }]}>{member.name.charAt(0).toUpperCase()}</Text>
                  )}
                </TouchableOpacity>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.memberName, { color: colors.text }]}>{member.name}</Text>
                  <Text style={[styles.dueLabel, { color: colors.danger, fontWeight: '600' }]}>
                    {daysOverdue === 0 ? 'Due Today' : `${daysOverdue} day${daysOverdue > 1 ? 's' : ''} overdue`}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => router.push(`/collect-fee?memberId=${member.id}` as any)}
                  style={[styles.markPaidBtn, { backgroundColor: colors.primary }]}
                >
                  <Text style={styles.markPaidText}>Collect Fee</Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  welcomeSection: { paddingHorizontal: AppSpacing.xl, paddingTop: AppSpacing.md, paddingBottom: AppSpacing.lg },
  welcomeSubtitle: { fontSize: 16, fontWeight: '400', lineHeight: 24 },

  bentoGrid: { paddingHorizontal: AppSpacing.xl, gap: AppSpacing.md, marginBottom: AppSpacing.xl },
  bentoRow: { flexDirection: 'row', gap: AppSpacing.md },
  bentoCard: { borderRadius: AppRadius.xxl, padding: AppSpacing.xl },
  bentoCardSmall: { flex: 1, borderRadius: AppRadius.xxl, padding: AppSpacing.lg },
  bentoLabel: { fontSize: 12, fontWeight: '600', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: AppSpacing.sm },
  bentoLabelSmall: { fontSize: 11, fontWeight: '600', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: AppSpacing.xs },
  bentoContent: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  bentoContentSmall: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  bentoValue: { fontSize: 48, fontWeight: '800', letterSpacing: -1 },
  bentoValueSmall: { fontSize: 32, fontWeight: '800', letterSpacing: -1 },

  financialSection: { paddingHorizontal: AppSpacing.xl, marginBottom: AppSpacing.xl, gap: AppSpacing.md },
  financialRow: { flexDirection: 'column', gap: AppSpacing.md, marginBottom: AppSpacing.md },
  incomeCard: { borderRadius: AppRadius.xxl, padding: AppSpacing.xl },
  financialLabel: { fontSize: 12, fontWeight: '600', letterSpacing: 1.5, textTransform: 'uppercase' },
  financialValue: { fontSize: 28, fontWeight: '700', marginTop: AppSpacing.sm },
  miniCard: { flex: 1, borderRadius: AppRadius.xxl, padding: AppSpacing.lg },
  miniValue: { fontSize: 20, fontWeight: '700', marginTop: AppSpacing.sm },

  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: AppSpacing.lg },
  sectionTitle: { fontSize: 20, fontWeight: '600' },

  remindersSection: { paddingHorizontal: AppSpacing.xl },
  viewAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  viewAllText: { fontSize: 12, fontWeight: '600', letterSpacing: 0.5 },
  emptyCard: { borderRadius: AppRadius.xxl, padding: AppSpacing.xxxl, alignItems: 'center', marginTop: AppSpacing.sm },
  emptyTitle: { fontSize: 17, fontWeight: '700', marginTop: AppSpacing.md },
  emptySubtitle: { fontSize: 13, marginTop: 4 },
  reminderCard: { borderRadius: AppRadius.xxl, padding: AppSpacing.lg, flexDirection: 'row', alignItems: 'center', marginBottom: AppSpacing.md },
  memberAvatar: { width: 48, height: 48, borderRadius: AppRadius.pill, alignItems: 'center', justifyContent: 'center', marginRight: AppSpacing.md, overflow: 'hidden' },
  memberAvatarImage: { width: '100%', height: '100%', borderRadius: AppRadius.pill },
  avatarText: { fontSize: 20, fontWeight: '700' },
  memberName: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  dueLabel: { fontSize: 14, fontWeight: '600' },
  markPaidBtn: { paddingHorizontal: AppSpacing.xl, paddingVertical: AppSpacing.sm, borderRadius: AppRadius.xl },
  markPaidText: { color: '#000', fontSize: 12, fontWeight: '700' },
});
