import { View, Text, ActivityIndicator, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { db } from '../../db/client';
import migrations from '../../drizzle/migrations';
import { useEffect, useState, useMemo } from 'react';
import { settings, expenseCategories, members, feeRecords, expenses } from '../../db/schema';
import { count } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { markFeeAsPaid } from '../../features/payments/PaymentActions';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { BarChart } from 'react-native-chart-kit';
import { Dimensions, StyleSheet, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme, spacing as AppSpacing, radius as AppRadius } from '../../constants/theme';
import { syncFeeReminders } from '../../utils/notifications';

const SCREEN_WIDTH = Dimensions.get('window').width;

export default function DashboardScreen() {
  const router = useRouter();
  const { isDark, colors, gradients, radius, spacing, shadow } = useAppTheme();
  const { success, error } = useMigrations(db, migrations);
  const [isSeeding, setIsSeeding] = useState(true);
  const [chartTimeframe, setChartTimeframe] = useState<'Daily' | 'Weekly' | 'Monthly'>('Monthly');

  const { data: membersData } = useLiveQuery(db.select().from(members));
  const { data: feesData } = useLiveQuery(db.select().from(feeRecords));
  const { data: expensesData } = useLiveQuery(db.select().from(expenses));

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
          { name: 'Rent' }, { name: 'Electricity' }, { name: 'Equipment Purchase' },
          { name: 'Equipment Repair' }, { name: 'Cleaning' }, { name: 'Miscellaneous' },
        ]);
      }
      await syncFeeReminders();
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
        if (latestFee.status === 'Paid') { paidCount++; }
        else {
          unpaidCount++;
          const dueDate = new Date(latestFee.dueDate);
          alerts.push({ member: m, fee: latestFee, isOverdue: dueDate < todayDate });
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
        <Text style={{ color: colors.textSecondary, marginTop: spacing.md, fontSize: 14 }}>Setting up GymFlow...</Text>
      </View>
    );
  }

  const profit = dashboardStats.monthlyIncome - dashboardStats.expenses;

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentContainerStyle={{ paddingBottom: spacing.xxxl }}>

      {/* Hero Header Card */}
      <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.heroCard, shadow(colors.primary, 0.4, 10)]}>
        <View style={styles.heroHeader}>
          <View>
            <Text style={styles.heroGreeting}>Good {new Date().getHours() < 12 ? 'Morning' : new Date().getHours() < 17 ? 'Afternoon' : 'Evening'} 👋</Text>
            <Text style={styles.heroTitle}>GymFlow Dashboard</Text>
          </View>
          <TouchableOpacity onPress={() => router.push('/add-expense')} style={styles.heroAddBtn}>
            <MaterialIcons name="add" size={20} color="white" />
          </TouchableOpacity>
        </View>

        {/* Profit Banner */}
        <View style={styles.profitBanner}>
          <Text style={styles.profitLabel}>Monthly Net Profit</Text>
          <Text style={[styles.profitValue, { color: profit >= 0 ? '#A7F3D0' : '#FCA5A5' }]}>
            {profit >= 0 ? '+' : ''}{profit.toLocaleString()}
          </Text>
          <View style={styles.profitRow}>
            <View style={styles.profitItem}>
              <MaterialIcons name="arrow-upward" size={14} color="#A7F3D0" />
              <Text style={styles.profitIncomeText}>{dashboardStats.monthlyIncome.toLocaleString()}</Text>
              <Text style={styles.profitSubLabel}>Income</Text>
            </View>
            <View style={styles.profitDivider} />
            <View style={styles.profitItem}>
              <MaterialIcons name="arrow-downward" size={14} color="#FCA5A5" />
              <Text style={styles.profitExpenseText}>{dashboardStats.expenses.toLocaleString()}</Text>
              <Text style={styles.profitSubLabel}>Expenses</Text>
            </View>
          </View>
        </View>
      </LinearGradient>

      {/* Quick Stats Row */}
      <View style={styles.statsGrid}>
        <StatCard icon="people" label="Members" value={dashboardStats.totalMembers.toString()} color={colors.primary} bg={isDark ? '#1E1B4B' : '#EEF2FF'} iconColor={colors.primaryMuted} />
        <StatCard icon="check-circle" label="Paid" value={dashboardStats.paid.toString()} color={colors.success} bg={colors.successBg} iconColor={colors.successMuted} />
        <StatCard icon="warning" label="Unpaid" value={dashboardStats.unpaid.toString()} color={colors.warning} bg={colors.warningBg} iconColor={colors.warningMuted} />
        <StatCard icon="today" label="Today" value={dashboardStats.todayIncome.toLocaleString()} color={colors.info} bg={colors.infoBg} iconColor="#67E8F9" />
      </View>

      {/* Chart */}
      <View style={[styles.section, { backgroundColor: colors.card, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border }, shadow(isDark ? '#000' : '#000', 0.08, 3)]}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Financial Overview</Text>
          <View style={[styles.segControl, { backgroundColor: colors.surfaceAlt }]}>
            {(['Daily', 'Weekly', 'Monthly'] as const).map((tf) => (
              <TouchableOpacity key={tf} onPress={() => setChartTimeframe(tf)} style={[styles.segBtn, chartTimeframe === tf && { backgroundColor: colors.primary }]}>
                <Text style={[styles.segText, { color: chartTimeframe === tf ? '#FFFFFF' : colors.textSecondary }]}>{tf}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        <BarChart
          data={{ labels: ['Income', 'Expenses'], datasets: [{ data: [dashboardStats.chartIncome, dashboardStats.chartExpenses] }] }}
          width={SCREEN_WIDTH - 56}
          height={180}
          yAxisLabel="" yAxisSuffix=""
          chartConfig={{
            backgroundGradientFrom: colors.card,
            backgroundGradientTo: colors.card,
            decimalPlaces: 0,
            color: (opacity = 1) => `rgba(129, 140, 248, ${opacity})`,
            labelColor: () => colors.textSecondary,
            barPercentage: 0.6,
          }}
          style={{ borderRadius: radius.md }}
          fromZero
        />
      </View>

      {/* Smart Reminders */}
      <View style={styles.remindersSection}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Smart Reminders</Text>
          {dashboardStats.alerts.length > 0 && (
            <View style={[styles.badge, { backgroundColor: colors.danger }]}>
              <Text style={styles.badgeText}>{dashboardStats.alerts.length}</Text>
            </View>
          )}
        </View>

        {dashboardStats.alerts.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }]}>
            <Text style={{ fontSize: 36 }}>🎉</Text>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>All caught up!</Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>No unpaid fees at the moment.</Text>
          </View>
        ) : (
          dashboardStats.alerts.map((alert) => (
            <View key={alert.fee.id} style={[styles.alertCard, { backgroundColor: colors.card, borderLeftColor: alert.isOverdue ? colors.danger : '#F59E0B' }, shadow('#000', 0.06, 2)]}>
              <View style={[styles.avatar, { backgroundColor: alert.isOverdue ? colors.dangerBg : '#FEF3C7' }]}>
                <Text style={[styles.avatarText, { color: alert.isOverdue ? '#DC2626' : colors.warning }]}>
                  {alert.member.name.charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.alertName, { color: colors.text }]}>{alert.member.name}</Text>
                <Text style={[styles.alertPhone, { color: colors.textMuted }]}>{alert.member.phone}</Text>
                <View style={styles.alertMeta}>
                  <MaterialIcons name="calendar-today" size={11} color={alert.isOverdue ? colors.danger : '#F59E0B'} />
                  <Text style={[styles.alertDue, { color: alert.isOverdue ? colors.danger : '#F59E0B' }]}>
                    {alert.isOverdue ? 'OVERDUE · ' : 'Due '}{new Date(alert.fee.dueDate).toLocaleDateString()}
                  </Text>
                </View>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.alertAmount, { color: colors.text }]}>{alert.fee.amount}</Text>
                <TouchableOpacity onPress={() => handleMarkAsPaid(alert.fee.id)} style={[styles.paidBtn, { backgroundColor: colors.primary, borderRadius: radius.sm + 2 }]}>
                  <Text style={styles.paidBtnText}>Mark Paid</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </View>
    </ScrollView>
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
  heroCard: { margin: AppSpacing.lg, marginBottom: AppSpacing.sm, borderRadius: AppRadius.xxl, padding: AppSpacing.xl, paddingTop: 56 },
  heroHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: AppSpacing.xxl },
  heroGreeting: { color: 'rgba(255,255,255,0.7)', fontSize: 13, fontWeight: '500' },
  heroTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', marginTop: 2 },
  heroAddBtn: { backgroundColor: 'rgba(255,255,255,0.2)', padding: AppSpacing.sm + 2, borderRadius: AppRadius.md + 2 },
  profitBanner: { backgroundColor: 'rgba(0,0,0,0.2)', borderRadius: AppRadius.lg, padding: AppSpacing.lg },
  profitLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '600', letterSpacing: 1, textTransform: 'uppercase' },
  profitValue: { fontSize: 38, fontWeight: '900', marginTop: 4, marginBottom: AppSpacing.md },
  profitRow: { flexDirection: 'row', alignItems: 'center' },
  profitItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  profitDivider: { width: 1, height: 24, backgroundColor: 'rgba(255,255,255,0.3)', marginHorizontal: AppSpacing.lg },
  profitIncomeText: { color: '#A7F3D0', fontWeight: '700', fontSize: 14 },
  profitExpenseText: { color: '#FCA5A5', fontWeight: '700', fontSize: 14 },
  profitSubLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 11, marginLeft: 2 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: AppSpacing.lg, gap: 10, marginBottom: AppSpacing.sm },
  statCard: { flex: 1, minWidth: '45%', borderRadius: AppRadius.lg, padding: 14, gap: 6 },
  statIcon: { width: 36, height: 36, borderRadius: AppRadius.sm + 2, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  statValue: { fontSize: 20, fontWeight: '800' },
  statLabel: { fontSize: 11, fontWeight: '500' },
  section: { margin: AppSpacing.lg, marginTop: AppSpacing.sm, padding: AppSpacing.lg },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: AppSpacing.md },
  sectionTitle: { fontSize: 17, fontWeight: '700' },
  segControl: { flexDirection: 'row', borderRadius: AppRadius.sm + 2, padding: 3 },
  segBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: AppRadius.sm },
  segText: { fontSize: 11, fontWeight: '600' },
  remindersSection: { paddingHorizontal: AppSpacing.lg },
  badge: { minWidth: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { color: '#FFF', fontSize: 11, fontWeight: '700' },
  emptyCard: { borderRadius: AppRadius.xl, padding: AppSpacing.xxxl, alignItems: 'center', marginTop: AppSpacing.sm },
  emptyTitle: { fontSize: 17, fontWeight: '700', marginTop: AppSpacing.md },
  emptySubtitle: { fontSize: 13, marginTop: 4 },
  alertCard: { borderRadius: AppRadius.lg, padding: 14, flexDirection: 'row', alignItems: 'center', marginBottom: AppSpacing.md - 2, borderLeftWidth: 4 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginRight: AppSpacing.md },
  avatarText: { fontSize: 18, fontWeight: '800' },
  alertName: { fontSize: 15, fontWeight: '700' },
  alertPhone: { fontSize: 12, marginTop: 1 },
  alertMeta: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 4 },
  alertDue: { fontSize: 11, fontWeight: '600' },
  alertAmount: { fontWeight: '800', fontSize: 16, marginBottom: 6 },
  paidBtn: { paddingHorizontal: AppSpacing.md, paddingVertical: 6, borderRadius: AppRadius.sm + 2 },
  paidBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
});
