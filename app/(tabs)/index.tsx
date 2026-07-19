import { View, Text, ActivityIndicator, ScrollView, TouchableOpacity, Alert, RefreshControl } from 'react-native';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { db, refreshDatabase, subscribeToRefresh } from '../../db/client';
import migrations from '../../drizzle/migrations';
import { useEffect, useState, useMemo, useCallback } from 'react';
import { settings, expenseCategories, members, feeRecords, expenses } from '../../db/schema';
import { count } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { markFeeAsPaid } from '../../features/payments/PaymentActions';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { BarChart } from 'react-native-chart-kit';
import { Dimensions, StyleSheet, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme, spacing as AppSpacing, radius as AppRadius } from '../../constants/theme';

import { AppHeader } from '../../components/AppHeader';

const SCREEN_WIDTH = Dimensions.get('window').width;

export default function DashboardScreen() {
  const router = useRouter();
  const { isDark, colors, gradients, radius, spacing, shadow } = useAppTheme();
  const { success, error } = useMigrations(db, migrations);
  const [isSeeding, setIsSeeding] = useState(true);
  const [chartTimeframe, setChartTimeframe] = useState<'Daily' | 'Weekly' | 'Monthly'>('Monthly');
  const [refreshing, setRefreshing] = useState(false);

  const [membersData, setMembersData] = useState<any[]>([]);
  const [feesData, setFeesData] = useState<any[]>([]);
  const [expensesData, setExpensesData] = useState<any[]>([]);

  const fetchData = async () => {
    try {
      const m = await db.select().from(members);
      const f = await db.select().from(feeRecords);
      const e = await db.select().from(expenses);
      setMembersData(m);
      setFeesData(f);
      setExpensesData(e);
    } catch (error) {
      console.error(error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      // Only fetch data after migrations are successful
      if (success && !isSeeding) {
        fetchData();
      }
    }, [success, isSeeding])
  );

  // Subscribe to global refresh events
  useEffect(() => {
    // Only subscribe after migrations are successful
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
      // Refresh database and sync notifications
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
      if (categoriesCount[0].value < 15) {
        // Clear and re-seed with full gym category list
        await db.delete(expenseCategories);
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

  const handleMarkAsPaid = async (feeId: number) => {
    try {
      await markFeeAsPaid(feeId);
      Alert.alert('✅ Success', "Fee marked as paid! Next month's fee has been scheduled.");
    } catch (e) {
      Alert.alert('Error', 'Failed to update fee record');
    }
  };

  const dashboardStats = useMemo(() => {
    if (!membersData || !feesData || !expensesData) {
      return { totalMembers: 0, paid: 0, unpaid: 0, totalIncome: 0, monthlyIncome: 0, todayIncome: 0, expenses: 0, chartIncome: 0, chartExpenses: 0, alerts: [] };
    }

    const todayDate = new Date(); todayDate.setHours(0, 0, 0, 0);
    const currentMonth = todayDate.getMonth();
    const currentYear = todayDate.getFullYear();
    const sevenDaysAgo = new Date(); sevenDaysAgo.setDate(todayDate.getDate() - 7); sevenDaysAgo.setHours(0, 0, 0, 0);

    let paidCount = 0, unpaidCount = 0, totalIncome = 0, monthlyIncome = 0, todayIncome = 0, monthlyExpenses = 0, chartIncome = 0, chartExpenses = 0;
    const alerts: any[] = [];

    membersData.forEach((m) => {
      const memberFees = feesData.filter(f => f.memberId === m.id).sort((a, b) => new Date(b.dueDate).getTime() - new Date(a.dueDate).getTime());
      const latestFee = memberFees[0];
      if (latestFee) {
        const dueDate = new Date(latestFee.dueDate);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const timeDiff = dueDate.getTime() - today.getTime();
        const daysUntilDue = timeDiff / (1000 * 3600 * 24);

        if (latestFee.status === 'Paid' || (latestFee.status === 'Unpaid' && daysUntilDue > 5)) {
          paidCount++;
        } else {
          unpaidCount++;
          alerts.push({ member: m, fee: latestFee, isOverdue: dueDate < today });
        }
      }
    });

    feesData.forEach(f => {
      if (f.status === 'Paid' && f.paidAt) {
        const paidDate = new Date(f.paidAt);
        const paidDateStart = new Date(paidDate); paidDateStart.setHours(0, 0, 0, 0);
        totalIncome += f.amount;
        if (paidDate.getMonth() === currentMonth && paidDate.getFullYear() === currentYear) {
          monthlyIncome += f.amount;
          if (chartTimeframe === 'Monthly') chartIncome += f.amount;
        }
        if (paidDateStart.getTime() === todayDate.getTime()) {
          todayIncome += f.amount;
          if (chartTimeframe === 'Daily') chartIncome += f.amount;
        }
        if (chartTimeframe === 'Weekly' && paidDateStart >= sevenDaysAgo) chartIncome += f.amount;
      }
    });

    expensesData.forEach(e => {
      const expDate = new Date(e.date); expDate.setHours(0, 0, 0, 0);
      if (expDate.getMonth() === currentMonth && expDate.getFullYear() === currentYear) {
        monthlyExpenses += e.amount;
        if (chartTimeframe === 'Monthly') chartExpenses += e.amount;
      }
      if (expDate.getTime() === todayDate.getTime() && chartTimeframe === 'Daily') chartExpenses += e.amount;
      if (chartTimeframe === 'Weekly' && expDate >= sevenDaysAgo) chartExpenses += e.amount;
    });

    alerts.sort((a, b) => new Date(a.fee.dueDate).getTime() - new Date(b.fee.dueDate).getTime());
    return { totalMembers: membersData.length, paid: paidCount, unpaid: unpaidCount, totalIncome, monthlyIncome, todayIncome, expenses: monthlyExpenses, chartIncome, chartExpenses, alerts };
  }, [membersData, feesData, expensesData, chartTimeframe]);

  if (error) return <View style={[styles.center, { backgroundColor: colors.background }]}><Text style={{ color: colors.danger }}>Migration error: {error.message}</Text></View>;
  if (!success || isSeeding || !membersData || !feesData) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primaryMuted} />
        <Text style={{ color: colors.textSecondary, marginTop: spacing.md, fontSize: 14 }}>Setting up LiftDesk...</Text>
      </View>
    );
  }

  const profit = dashboardStats.monthlyIncome - dashboardStats.expenses;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader title="Dashboard" icon="dashboard" />
      
      <ScrollView 
        style={{ flex: 1 }} 
        contentContainerStyle={{ paddingBottom: spacing.xxxl }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >

        {/* Welcome Section */}
        <View style={styles.welcomeSection}>
          <Text style={[styles.welcomeSubtitle, { color: colors.textMuted }]}>Welcome back. Here is your gym's performance overview.</Text>
        </View>

        {/* Bento Grid: Summary Cards in Row */}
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
              <Text style={[styles.bentoLabelSmall, { color: colors.textSecondary }]}>PAID</Text>
              <View style={styles.bentoContentSmall}>
                <Text style={[styles.bentoValueSmall, { color: colors.text }]}>{dashboardStats.paid}</Text>
                <MaterialIcons name="check-circle" size={28} color="#10B981" />
              </View>
            </View>

            <View style={[styles.bentoCardSmall, { backgroundColor: colors.surfaceContainerLow, borderLeftColor: colors.danger, borderLeftWidth: 4 }, shadow('#000', 0.08, 3)]}>
              <Text style={[styles.bentoLabelSmall, { color: colors.textSecondary }]}>UNPAID</Text>
              <View style={styles.bentoContentSmall}>
                <Text style={[styles.bentoValueSmall, { color: colors.text }]}>{dashboardStats.unpaid}</Text>
                <MaterialIcons name="error" size={28} color={colors.danger} />
              </View>
            </View>
          </View>
        </View>

      {/* Financial Overview Section */}
      <View style={styles.financialSection}>
        <View style={styles.financialRow}>
          {/* Total Income Card */}
          <View style={[styles.incomeCard, { backgroundColor: colors.primaryContainer }, shadow('#000', 0.08, 3)]}>
            <Text style={[styles.financialLabel, { color: colors.onPrimaryContainer, opacity: 0.8 }]}>TOTAL INCOME</Text>
            <Text style={[styles.financialValue, { color: colors.onPrimaryContainer }]}>PKR {dashboardStats.monthlyIncome.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.00</Text>
            <View style={styles.changeTag}>
              <Text style={[styles.changeText, { color: colors.onPrimaryContainer }]}>+12% from last month</Text>
            </View>
          </View>

          {/* Expenses & Profit */}
          <View style={{ flex: 1, gap: spacing.md }}>
            <View style={[styles.miniCard, { backgroundColor: colors.surfaceContainerLow }, shadow('#000', 0.08, 2)]}>
              <Text style={[styles.financialLabel, { color: colors.textSecondary }]}>TOTAL EXPENSES</Text>
              <Text style={[styles.miniValue, { color: colors.text }]}>PKR {dashboardStats.expenses.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.00</Text>
            </View>
            <View style={[styles.miniCard, { backgroundColor: colors.surfaceContainerHigh }, shadow('#000', 0.08, 2)]}>
              <Text style={[styles.financialLabel, { color: colors.textSecondary }]}>NET PROFIT</Text>
              <Text style={[styles.miniValue, { color: colors.primary }]}>PKR {profit.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.00</Text>
            </View>
          </View>
        </View>

        {/* Revenue Chart Placeholder */}
        <View style={[styles.chartCard, { backgroundColor: colors.surfaceContainerLow }, shadow('#000', 0.08, 2)]}>
          <View style={styles.chartHeader}>
            <Text style={[styles.chartTitle, { color: colors.text }]}>Revenue Distribution</Text>
            <View style={[styles.chartSelect, { backgroundColor: colors.surfaceContainer, borderColor: colors.border }]}>
              <Text style={[styles.chartSelectText, { color: colors.text }]}>Last 30 Days</Text>
            </View>
          </View>
          <View style={styles.chartPlaceholder}>
            <View style={styles.barChartContainer}>
              {[40, 60, 45, 80, 70, 90, 100].map((height, i) => (
                <View key={i} style={styles.barWrapper}>
                  <View style={[styles.bar, { 
                    height: `${height}%`, 
                    backgroundColor: i === 6 ? colors.primary : `${colors.primary}40`
                  }]} />
                </View>
              ))}
            </View>
            <Text style={[styles.chartCaption, { color: colors.textSecondary }]}>
              Daily membership activations showing steady growth.
            </Text>
          </View>
        </View>
      </View>

      {/* Smart Fee Reminders Section */}
      <View style={styles.remindersSection}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Smart Fee Reminders</Text>
          {dashboardStats.alerts.length > 0 && (
            <TouchableOpacity style={styles.viewAllBtn}>
              <Text style={[styles.viewAllText, { color: colors.primary }]}>View All Unpaid</Text>
              <MaterialIcons name="arrow-forward" size={14} color={colors.primary} />
            </TouchableOpacity>
          )}
        </View>

        {dashboardStats.alerts.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: colors.surfaceContainerLow, borderWidth: 0, borderColor: colors.border }]}>
            <Text style={{ fontSize: 36 }}>🎉</Text>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>All caught up!</Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>No unpaid fees at the moment.</Text>
          </View>
        ) : (
          dashboardStats.alerts.slice(0, 5).map((alert) => (
            <View 
              key={alert.fee.id} 
              style={[
                styles.reminderCard, 
                { 
                  backgroundColor: alert.isOverdue ? `${colors.danger}20` : colors.surfaceContainerLow,
                  borderColor: alert.isOverdue ? `${colors.danger}20` : 'transparent',
                  borderWidth: alert.isOverdue ? 1 : 0,
                }, 
                shadow('#000', 0.08, 2)
              ]}
            >
              <TouchableOpacity 
                onPress={() => router.push(`/member/${alert.member.id}`)}
                style={[styles.memberAvatar, { backgroundColor: 'transparent', borderWidth: 2, borderColor: alert.isOverdue ? colors.danger : colors.primary }]}
              >
                {alert.member.photo ? (
                  <Image 
                    source={{ uri: alert.member.photo }} 
                    style={styles.memberAvatarImage}
                  />
                ) : (
                  <Text style={[styles.avatarText, { color: colors.text }]}>
                    {alert.member.name.charAt(0).toUpperCase()}
                  </Text>
                )}
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={[styles.memberName, { color: colors.text }]}>{alert.member.name}</Text>
                <Text style={[styles.dueLabel, { color: alert.isOverdue ? colors.danger : colors.textSecondary, fontWeight: '600' }]}>
                  {alert.isOverdue ? 'Overdue: ' : 'Due: '}{new Date(alert.fee.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </Text>
                <Text style={[styles.dueDaysLabel, { color: alert.isOverdue ? colors.danger : colors.warning }]}>
                  {(() => {
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    const dueDate = new Date(alert.fee.dueDate);
                    dueDate.setHours(0, 0, 0, 0);
                    const timeDiff = dueDate.getTime() - today.getTime();
                    const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24));
                    
                    if (daysDiff < 0) {
                      const overdueDays = Math.abs(daysDiff);
                      return `${overdueDays} din pehle overdue`;
                    } else if (daysDiff === 0) {
                      return 'Aaj due hai';
                    } else if (daysDiff === 1) {
                      return 'Kal due hai';
                    } else {
                      return `${daysDiff} din baad due hai`;
                    }
                  })()}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 8 }}>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[styles.balanceLabel, { color: colors.textSecondary }]}>BALANCE</Text>
                  <Text style={[styles.balanceAmount, { color: colors.text }]}>PKR {alert.fee.amount}.00</Text>
                </View>
                <TouchableOpacity 
                  onPress={() => handleMarkAsPaid(alert.fee.id)} 
                  style={[styles.markPaidBtn, { backgroundColor: colors.primary }]}
                >
                  <Text style={styles.markPaidText}>Mark as Paid</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </View>
      </ScrollView>
    </View>
  );
}

function StatCard({ icon, label, value, color, bg, iconColor }: { icon: any, label: string, value: string, color: string, bg: string, iconColor: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.statCard, { backgroundColor: bg }]}>
      <View style={[styles.statIcon, { backgroundColor: `${iconColor}30` }]}>
        <MaterialIcons name={icon} size={18} color={iconColor} />
      </View>
      <Text style={[styles.statValue, { color: colors.text }]} numberOfLines={1}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  
  // Welcome Section
  welcomeSection: { 
    paddingHorizontal: AppSpacing.xl, 
    paddingTop: AppSpacing.md,
    paddingBottom: AppSpacing.lg,
  },
  welcomeLabel: { 
    fontSize: 12, 
    fontWeight: '600', 
    letterSpacing: 1.5, 
    textTransform: 'uppercase',
    marginBottom: AppSpacing.xs,
  },
  welcomeTitle: { 
    fontSize: 24, 
    fontWeight: '700', 
    letterSpacing: -0.5,
    marginBottom: AppSpacing.xs,
  },
  welcomeSubtitle: { 
    fontSize: 16, 
    fontWeight: '400',
    lineHeight: 24,
  },

  // Bento Grid
  bentoGrid: { 
    paddingHorizontal: AppSpacing.xl,
    gap: AppSpacing.md,
    marginBottom: AppSpacing.xl,
  },
  bentoRow: {
    flexDirection: 'row',
    gap: AppSpacing.md,
  },
  bentoCard: { 
    borderRadius: AppRadius.xxl, 
    padding: AppSpacing.xl,
  },
  bentoCardSmall: {
    flex: 1,
    borderRadius: AppRadius.xxl, 
    padding: AppSpacing.lg,
  },
  bentoLabel: { 
    fontSize: 12, 
    fontWeight: '600', 
    letterSpacing: 1.5, 
    textTransform: 'uppercase',
    marginBottom: AppSpacing.sm,
  },
  bentoLabelSmall: { 
    fontSize: 11, 
    fontWeight: '600', 
    letterSpacing: 1.5, 
    textTransform: 'uppercase',
    marginBottom: AppSpacing.xs,
  },
  bentoContent: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'flex-end',
  },
  bentoContentSmall: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'flex-end',
  },
  bentoValue: { 
    fontSize: 48, 
    fontWeight: '800',
    letterSpacing: -1,
  },
  bentoValueSmall: { 
    fontSize: 32, 
    fontWeight: '800',
    letterSpacing: -1,
  },

  // Financial Section
  financialSection: { 
    paddingHorizontal: AppSpacing.xl,
    marginBottom: AppSpacing.xl,
    gap: AppSpacing.md,
  },
  financialRow: { 
    flexDirection: 'column',
    gap: AppSpacing.md,
    marginBottom: AppSpacing.md,
  },
  incomeCard: { 
    borderRadius: AppRadius.xxl, 
    padding: AppSpacing.xl,
  },
  financialLabel: { 
    fontSize: 12, 
    fontWeight: '600', 
    letterSpacing: 1.5, 
    textTransform: 'uppercase',
  },
  financialValue: { 
    fontSize: 32, 
    fontWeight: '700',
    marginTop: AppSpacing.sm,
    marginBottom: AppSpacing.md,
  },
  changeTag: { 
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignSelf: 'flex-start',
    paddingHorizontal: AppSpacing.md,
    paddingVertical: AppSpacing.xs,
    borderRadius: AppRadius.pill,
  },
  changeText: { 
    fontSize: 12, 
    fontWeight: '600',
  },
  miniCard: { 
    flex: 1,
    borderRadius: AppRadius.xxl, 
    padding: AppSpacing.lg,
  },
  miniValue: { 
    fontSize: 20, 
    fontWeight: '700',
    marginTop: AppSpacing.sm,
  },

  // Chart Section
  chartCard: {
    borderRadius: AppRadius.xxl,
    padding: AppSpacing.xl,
    minHeight: 300,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: AppSpacing.xl,
  },
  chartTitle: {
    fontSize: 20,
    fontWeight: '600',
  },
  chartSelect: {
    paddingHorizontal: AppSpacing.md,
    paddingVertical: AppSpacing.sm,
    borderRadius: AppRadius.sm,
    borderWidth: 0,
  },
  chartSelectText: {
    fontSize: 14,
    fontWeight: '600',
  },
  chartPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  barChartContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 160,
    width: '100%',
    maxWidth: 400,
    gap: 8,
    marginBottom: AppSpacing.lg,
  },
  barWrapper: {
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
  },
  bar: {
    width: '100%',
    borderTopLeftRadius: AppRadius.sm,
    borderTopRightRadius: AppRadius.sm,
  },
  chartCaption: {
    fontSize: 14,
    textAlign: 'center',
  },
  section: { 
    marginHorizontal: AppSpacing.xl,
    marginBottom: AppSpacing.xl,
    padding: AppSpacing.xl, 
    borderRadius: AppRadius.xxl,
  },
  sectionHeader: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    marginBottom: AppSpacing.lg,
  },
  sectionTitle: { 
    fontSize: 20, 
    fontWeight: '600',
  },
  segControl: { 
    flexDirection: 'row', 
    borderRadius: AppRadius.sm + 2, 
    padding: 3,
  },
  segBtn: { 
    paddingHorizontal: 10, 
    paddingVertical: 5, 
    borderRadius: AppRadius.sm,
  },
  segText: { 
    fontSize: 11, 
    fontWeight: '600',
  },

  // Reminders Section
  remindersSection: { 
    paddingHorizontal: AppSpacing.xl,
  },
  viewAllBtn: { 
    flexDirection: 'row', 
    alignItems: 'center',
    gap: 4,
  },
  viewAllText: { 
    fontSize: 12, 
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  emptyCard: { 
    borderRadius: AppRadius.xxl, 
    padding: AppSpacing.xxxl, 
    alignItems: 'center', 
    marginTop: AppSpacing.sm,
  },
  emptyTitle: { 
    fontSize: 17, 
    fontWeight: '700', 
    marginTop: AppSpacing.md,
  },
  emptySubtitle: { 
    fontSize: 13, 
    marginTop: 4,
  },
  reminderCard: { 
    borderRadius: AppRadius.xxl, 
    padding: AppSpacing.lg,
    flexDirection: 'row', 
    alignItems: 'center', 
    marginBottom: AppSpacing.md,
  },
  memberAvatar: { 
    width: 48, 
    height: 48, 
    borderRadius: AppRadius.pill, 
    alignItems: 'center', 
    justifyContent: 'center', 
    marginRight: AppSpacing.md,
  },
  memberAvatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: AppRadius.pill,
  },
  avatarText: { 
    fontSize: 20, 
    fontWeight: '700',
  },
  memberName: { 
    fontSize: 16, 
    fontWeight: '700',
    marginBottom: 4,
  },
  memberPhone: { 
    fontSize: 14, 
    marginTop: 2,
  },
  dueRow: { 
    marginTop: 6,
  },
  dueLabel: { 
    fontSize: 14, 
    fontWeight: '600',
  },
  dueDaysLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
    fontStyle: 'italic',
  },
  balanceLabel: { 
    fontSize: 12, 
    fontWeight: '600', 
    letterSpacing: 1.5, 
    textTransform: 'uppercase',
  },
  balanceAmount: { 
    fontSize: 16, 
    fontWeight: '700',
    marginTop: 2,
  },
  markPaidBtn: { 
    paddingHorizontal: AppSpacing.xl, 
    paddingVertical: AppSpacing.sm,
    borderRadius: AppRadius.xl,
  },
  markPaidText: { 
    color: '#000', 
    fontSize: 12, 
    fontWeight: '700',
  },

  // Stats (removed - keeping for legacy compatibility)
  statsGrid: { display: 'none' },
  statCard: { display: 'none' },
  statIcon: { display: 'none' },
  statValue: { display: 'none' },
  statLabel: { display: 'none' },
});
