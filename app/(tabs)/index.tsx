import { View, Text, ActivityIndicator, ScrollView, TouchableOpacity, Alert, useColorScheme } from 'react-native';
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

const SCREEN_WIDTH = Dimensions.get('window').width;

export default function DashboardScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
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

  if (error) return <View style={styles.center}><Text style={{ color: '#EF4444' }}>Migration error: {error.message}</Text></View>;
  if (!success || isSeeding || !membersData || !feesData) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#818CF8" />
        <Text style={{ color: '#9CA3AF', marginTop: 12, fontSize: 14 }}>Setting up GymFlow...</Text>
      </View>
    );
  }

  const profit = dashboardStats.monthlyIncome - dashboardStats.expenses;

  return (
    <ScrollView style={[styles.container, { backgroundColor: isDark ? '#0F0F1A' : '#F3F4F6' }]} contentContainerStyle={{ paddingBottom: 32 }}>
      
      {/* Hero Header Card */}
      <LinearGradient colors={['#4F46E5', '#7C3AED', '#A855F7']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroCard}>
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
        <StatCard icon="people" label="Members" value={dashboardStats.totalMembers.toString()} color="#4F46E5" bg={isDark ? '#1E1B4B' : '#EEF2FF'} iconColor="#818CF8" />
        <StatCard icon="check-circle" label="Paid" value={dashboardStats.paid.toString()} color="#059669" bg={isDark ? '#064E3B' : '#ECFDF5'} iconColor="#34D399" />
        <StatCard icon="warning" label="Unpaid" value={dashboardStats.unpaid.toString()} color="#D97706" bg={isDark ? '#451A03' : '#FFFBEB'} iconColor="#FCD34D" />
        <StatCard icon="today" label="Today" value={dashboardStats.todayIncome.toLocaleString()} color="#0891B2" bg={isDark ? '#164E63' : '#ECFEFF'} iconColor="#67E8F9" />
      </View>

      {/* Chart */}
      <View style={[styles.section, { backgroundColor: isDark ? '#1A1A2E' : '#FFFFFF', borderRadius: 20 }]}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: isDark ? '#F9FAFB' : '#111827' }]}>Financial Overview</Text>
          <View style={[styles.segControl, { backgroundColor: isDark ? '#374151' : '#F3F4F6' }]}>
            {(['Daily', 'Weekly', 'Monthly'] as const).map((tf) => (
              <TouchableOpacity key={tf} onPress={() => setChartTimeframe(tf)} style={[styles.segBtn, chartTimeframe === tf && { backgroundColor: '#4F46E5' }]}>
                <Text style={[styles.segText, { color: chartTimeframe === tf ? '#FFFFFF' : (isDark ? '#9CA3AF' : '#6B7280') }]}>{tf}</Text>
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
            backgroundGradientFrom: isDark ? '#1A1A2E' : '#FFFFFF',
            backgroundGradientTo: isDark ? '#1A1A2E' : '#FFFFFF',
            decimalPlaces: 0,
            color: (opacity = 1) => `rgba(129, 140, 248, ${opacity})`,
            labelColor: () => isDark ? '#9CA3AF' : '#6B7280',
            barPercentage: 0.6,
          }}
          style={{ borderRadius: 12 }}
          fromZero
        />
      </View>

      {/* Smart Reminders */}
      <View style={styles.remindersSection}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: isDark ? '#F9FAFB' : '#111827' }]}>Smart Reminders</Text>
          {dashboardStats.alerts.length > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{dashboardStats.alerts.length}</Text>
            </View>
          )}
        </View>

        {dashboardStats.alerts.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: isDark ? '#1A1A2E' : '#FFFFFF' }]}>
            <Text style={{ fontSize: 36 }}>🎉</Text>
            <Text style={[styles.emptyTitle, { color: isDark ? '#F9FAFB' : '#111827' }]}>All caught up!</Text>
            <Text style={[styles.emptySubtitle, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>No unpaid fees at the moment.</Text>
          </View>
        ) : (
          dashboardStats.alerts.map((alert) => (
            <View key={alert.fee.id} style={[styles.alertCard, { backgroundColor: isDark ? '#1A1A2E' : '#FFFFFF', borderLeftColor: alert.isOverdue ? '#EF4444' : '#F59E0B' }]}>
              <View style={[styles.avatar, { backgroundColor: alert.isOverdue ? '#FEE2E2' : '#FEF3C7' }]}>
                <Text style={[styles.avatarText, { color: alert.isOverdue ? '#DC2626' : '#D97706' }]}>
                  {alert.member.name.charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.alertName, { color: isDark ? '#F9FAFB' : '#111827' }]}>{alert.member.name}</Text>
                <Text style={[styles.alertPhone, { color: isDark ? '#6B7280' : '#9CA3AF' }]}>{alert.member.phone}</Text>
                <View style={styles.alertMeta}>
                  <MaterialIcons name="calendar-today" size={11} color={alert.isOverdue ? '#EF4444' : '#F59E0B'} />
                  <Text style={[styles.alertDue, { color: alert.isOverdue ? '#EF4444' : '#F59E0B' }]}>
                    {alert.isOverdue ? 'OVERDUE · ' : 'Due '}{new Date(alert.fee.dueDate).toLocaleDateString()}
                  </Text>
                </View>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.alertAmount, { color: isDark ? '#F9FAFB' : '#111827' }]}>{alert.fee.amount}</Text>
                <TouchableOpacity onPress={() => handleMarkAsPaid(alert.fee.id)} style={styles.paidBtn}>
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
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  return (
    <View style={[styles.statCard, { backgroundColor: bg }]}>
      <View style={[styles.statIcon, { backgroundColor: `${iconColor}30` }]}>
        <MaterialIcons name={icon} size={18} color={iconColor} />
      </View>
      <Text style={[styles.statValue, { color: isDark ? '#F9FAFB' : '#111827' }]} numberOfLines={1}>{value}</Text>
      <Text style={[styles.statLabel, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0F0F1A' },
  heroCard: { margin: 16, marginBottom: 8, borderRadius: 24, padding: 20, paddingTop: 56, shadowColor: '#4F46E5', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.4, shadowRadius: 16, elevation: 10 },
  heroHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 },
  heroGreeting: { color: 'rgba(255,255,255,0.7)', fontSize: 13, fontWeight: '500' },
  heroTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', marginTop: 2 },
  heroAddBtn: { backgroundColor: 'rgba(255,255,255,0.2)', padding: 10, borderRadius: 14 },
  profitBanner: { backgroundColor: 'rgba(0,0,0,0.2)', borderRadius: 16, padding: 16 },
  profitLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '600', letterSpacing: 1, textTransform: 'uppercase' },
  profitValue: { fontSize: 38, fontWeight: '900', marginTop: 4, marginBottom: 12 },
  profitRow: { flexDirection: 'row', alignItems: 'center' },
  profitItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  profitDivider: { width: 1, height: 24, backgroundColor: 'rgba(255,255,255,0.3)', marginHorizontal: 16 },
  profitIncomeText: { color: '#A7F3D0', fontWeight: '700', fontSize: 14 },
  profitExpenseText: { color: '#FCA5A5', fontWeight: '700', fontSize: 14 },
  profitSubLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 11, marginLeft: 2 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, gap: 10, marginBottom: 8 },
  statCard: { flex: 1, minWidth: '45%', borderRadius: 16, padding: 14, gap: 6 },
  statIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  statValue: { fontSize: 20, fontWeight: '800' },
  statLabel: { fontSize: 11, fontWeight: '500' },
  section: { margin: 16, marginTop: 8, padding: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 3 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 17, fontWeight: '700' },
  segControl: { flexDirection: 'row', borderRadius: 10, padding: 3 },
  segBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  segText: { fontSize: 11, fontWeight: '600' },
  remindersSection: { paddingHorizontal: 16 },
  badge: { backgroundColor: '#EF4444', minWidth: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { color: '#FFF', fontSize: 11, fontWeight: '700' },
  emptyCard: { borderRadius: 20, padding: 32, alignItems: 'center', marginTop: 8 },
  emptyTitle: { fontSize: 17, fontWeight: '700', marginTop: 12 },
  emptySubtitle: { fontSize: 13, marginTop: 4 },
  alertCard: { borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', marginBottom: 10, borderLeftWidth: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  avatarText: { fontSize: 18, fontWeight: '800' },
  alertName: { fontSize: 15, fontWeight: '700' },
  alertPhone: { fontSize: 12, marginTop: 1 },
  alertMeta: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 4 },
  alertDue: { fontSize: 11, fontWeight: '600' },
  alertAmount: { fontWeight: '800', fontSize: 16, marginBottom: 6 },
  paidBtn: { backgroundColor: '#4F46E5', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  paidBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
});
