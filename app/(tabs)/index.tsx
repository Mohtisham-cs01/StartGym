import { View, Text, ScrollView, TouchableOpacity, RefreshControl, ActivityIndicator } from 'react-native';
import { useCallback, useState, memo } from 'react';
import { useSettings } from '../../hooks/useSettings';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { getDashboardStats, DashboardStats } from '../../db/queries';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Dimensions, StyleSheet, Image } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { useAppTheme, spacing as AppSpacing, radius as AppRadius } from '../../constants/theme';
import { formatCurrency } from '../../utils/feeCalculations';

import { AppHeader } from '../../components/AppHeader';

const SCREEN_WIDTH = Dimensions.get('window').width;

function hexToRgba(hex: string, opacity: number): string {
  const clean = hex.replace('#', '');
  const bigint = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

const EMPTY_STATS: DashboardStats = {
  totalMembers: 0, activeMembers: 0, dueToday: 0, dueThisWeek: 0,
  thisMonthIncome: 0, thisMonthExpenses: 0, profit: 0, pendingBalance: 0,
  overdue: [], trend: { labels: [], income: [], expenses: [] },
};

export default function DashboardScreen() {
  const router = useRouter();
  const { colors, shadow } = useAppTheme();
  const { currency } = useSettings();
  const [refreshing, setRefreshing] = useState(false);

  const fetchStats = useCallback(() => getDashboardStats(), []);
  const { data, loading, refetch } = useLiveQuery(fetchStats);
  const stats = data ?? EMPTY_STATS;

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const hasTrendData = stats.trend.income.some((v) => v > 0) || stats.trend.expenses.some((v) => v > 0);

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <AppHeader title="Dashboard" subtitle="Here's your gym's performance overview" icon="dashboard" />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader title="Dashboard" subtitle="Here's your gym's performance overview" icon="dashboard" />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 120, paddingTop: AppSpacing.lg }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} tintColor={colors.primary} />
        }
      >
        {/* Hero: This Month summary */}
        <View style={{ paddingHorizontal: AppSpacing.xl, marginBottom: AppSpacing.xl }}>
          <View style={[styles.heroCard, { backgroundColor: colors.surfaceContainerHigh, borderColor: colors.border }, shadow('#000', 0.2, 4)]}>
            <View style={styles.heroHeaderRow}>
              <View style={[styles.heroAccentDot, { backgroundColor: colors.primary }]} />
              <Text style={[styles.heroLabel, { color: colors.primary }]}>THIS MONTH</Text>
            </View>
            <View style={styles.heroRow}>
              <View style={styles.heroStat}>
                <Text style={[styles.heroStatLabel, { color: colors.textMuted }]}>Income</Text>
                <Text style={[styles.heroStatValue, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                  {formatCurrency(stats.thisMonthIncome, currency)}
                </Text>
              </View>
              <View style={[styles.heroDivider, { backgroundColor: colors.border }]} />
              <View style={styles.heroStat}>
                <Text style={[styles.heroStatLabel, { color: colors.textMuted }]}>Expenses</Text>
                <Text style={[styles.heroStatValue, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                  {formatCurrency(stats.thisMonthExpenses, currency)}
                </Text>
              </View>
              <View style={[styles.heroDivider, { backgroundColor: colors.border }]} />
              <View style={styles.heroStat}>
                <Text style={[styles.heroStatLabel, { color: colors.textMuted }]}>Profit</Text>
                <Text
                  style={[styles.heroStatValue, { color: stats.profit < 0 ? colors.overdue : colors.primary }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}
                >
                  {formatCurrency(stats.profit, currency)}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Metric grid */}
        <View style={styles.metricGrid}>
          <View style={styles.metricRow}>
            <MetricTile icon="people" label="Total Members" value={stats.totalMembers} color={colors.primary} colors={colors} shadow={shadow} />
            <MetricTile icon="check-circle" label="Active" value={stats.activeMembers} color={colors.success} iconColor={colors.primary} colors={colors} shadow={shadow} />
          </View>
          <View style={styles.metricRow}>
            <MetricTile icon="event" label="Due Today" value={stats.dueToday} color={colors.overdue} iconColor={colors.primary} colors={colors} shadow={shadow} />
            <MetricTile icon="date-range" label="Due This Week" value={stats.dueThisWeek} color={colors.warning} iconColor={colors.primary} colors={colors} shadow={shadow} />
          </View>
        </View>

        {/* Pending balance banner */}
        <View style={{ paddingHorizontal: AppSpacing.xl, marginBottom: AppSpacing.xl }}>
          <View style={[styles.balanceBanner, { backgroundColor: `${colors.warning}18`, borderColor: `${colors.warning}40` }]}>
            <View style={[styles.balanceIconWrap, { backgroundColor: `${colors.warning}25` }]}>
              <MaterialIcons name="account-balance-wallet" size={22} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.balanceLabel, { color: colors.warning }]}>PENDING BALANCE</Text>
              <Text style={[styles.balanceValue, { color: colors.text }]}>{formatCurrency(stats.pendingBalance, currency)}</Text>
            </View>
          </View>
        </View>

        {/* Trend chart */}
        {hasTrendData && (
          <View style={{ paddingHorizontal: AppSpacing.xl, marginBottom: AppSpacing.xl }}>
            <View style={[styles.chartCard, { backgroundColor: colors.surfaceContainerLow, borderColor: colors.border }, shadow('#000', 0.08, 2)]}>
              <View style={styles.chartHeaderRow}>
                <Text style={[styles.sectionTitle, { color: colors.text, fontSize: 16 }]}>Income vs Expenses</Text>
                <View style={styles.legendRow}>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: colors.primary }]} />
                    <Text style={{ color: colors.textMuted, fontSize: 11 }}>Income</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: colors.danger }]} />
                    <Text style={{ color: colors.textMuted, fontSize: 11 }}>Expenses</Text>
                  </View>
                </View>
              </View>
              <LineChart
                data={{
                  labels: stats.trend.labels,
                  datasets: [
                    // Trend values are minor units (paisa); the chart displays whole
                    // rupees, so scale down for the plotted values only.
                    { data: stats.trend.income.map((v) => v / 100), color: (o = 1) => hexToRgba(colors.primary, o), strokeWidth: 2 },
                    { data: stats.trend.expenses.map((v) => v / 100), color: (o = 1) => hexToRgba(colors.danger, o), strokeWidth: 2 },
                  ],
                }}
                width={SCREEN_WIDTH - AppSpacing.xl * 2 - AppSpacing.lg * 2}
                height={180}
                withInnerLines={false}
                withOuterLines={false}
                withShadow={false}
                chartConfig={{
                  backgroundGradientFrom: colors.surfaceContainerLow,
                  backgroundGradientTo: colors.surfaceContainerLow,
                  decimalPlaces: 0,
                  color: (o = 1) => hexToRgba(colors.textMuted, o),
                  labelColor: (o = 1) => hexToRgba(colors.textMuted, o),
                  propsForDots: { r: '3' },
                }}
                bezier
                style={{ marginLeft: -AppSpacing.lg, marginTop: AppSpacing.sm }}
              />
            </View>
          </View>
        )}

        {/* Overdue Members Banner — primary source, shown immediately on open */}
        <View style={styles.remindersSection}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Overdue Members</Text>
            {stats.overdue.length > 0 && (
              <TouchableOpacity style={styles.viewAllBtn} onPress={() => router.push('/(tabs)/members')}>
                <Text style={[styles.viewAllText, { color: colors.primary }]}>View All</Text>
                <MaterialIcons name="arrow-forward" size={14} color={colors.primary} />
              </TouchableOpacity>
            )}
          </View>

          {stats.overdue.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: colors.surfaceContainerLow, borderWidth: 0, borderColor: colors.border }]}>
              <Text style={{ fontSize: 36 }}>🎉</Text>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>All caught up!</Text>
              <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>No overdue members right now.</Text>
            </View>
          ) : (
            stats.overdue.map(({ member, daysOverdue }) => (
              <ReminderCard
                key={member.id}
                member={member}
                daysOverdue={daysOverdue}
                colors={colors}
                shadow={shadow}
                onPressAvatar={() => router.push(`/member/${member.id}`)}
                onPressCollect={() => router.push(`/collect-fee?memberId=${member.id}` as any)}
              />
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const MetricTile = memo(function MetricTile({ icon, label, value, color, iconColor, colors, shadow }: { icon: any; label: string; value: number; color: string; iconColor?: string; colors: any; shadow: any }) {
  return (
    <View style={[styles.metricTile, { backgroundColor: colors.surfaceContainerLow, borderColor: colors.border, borderLeftColor: color, borderLeftWidth: 4 }, shadow('#000', 0.08, 3)]}>
      <View style={[styles.metricIconWrap, { backgroundColor: `${color}20` }]}>
        <MaterialIcons name={icon} size={20} color={iconColor ?? color} />
      </View>
      <Text style={[styles.metricValue, { color: colors.text }]}>{value}</Text>
      <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  );
});

// Falls back to initials if photoUri is set but the file is missing/corrupt
// (e.g. after a partial restore) instead of rendering a blank box.
const ReminderAvatar = memo(function ReminderAvatar({ photoUri, name, textColor }: { photoUri?: string | null; name: string; textColor: string }) {
  const [failed, setFailed] = useState(false);
  if (photoUri && !failed) {
    return <Image source={{ uri: photoUri }} style={styles.memberAvatarImage} onError={() => setFailed(true)} />;
  }
  return <Text style={[styles.avatarText, { color: textColor }]}>{name.charAt(0).toUpperCase()}</Text>;
});

interface OverdueMember { id: number; name: string; memberCode: string; photoUri: string | null; dueDate: string }

const ReminderCard = memo(function ReminderCard({ member, daysOverdue, colors, shadow, onPressAvatar, onPressCollect }: {
  member: OverdueMember; daysOverdue: number; colors: any; shadow: any; onPressAvatar: () => void; onPressCollect: () => void;
}) {
  return (
    <View style={[styles.reminderCard, { backgroundColor: `${colors.overdue}15`, borderColor: `${colors.overdue}30`, borderWidth: 1 }, shadow('#000', 0.08, 2)]}>
      <TouchableOpacity
        onPress={onPressAvatar}
        style={[styles.memberAvatar, { backgroundColor: 'transparent', borderWidth: 2, borderColor: colors.overdue }]}
      >
        <ReminderAvatar photoUri={member.photoUri} name={member.name} textColor={colors.text} />
      </TouchableOpacity>
      <View style={{ flex: 1 }}>
        <Text style={[styles.memberName, { color: colors.text }]}>{member.name}</Text>
        <Text style={[styles.dueLabel, { color: colors.overdue, fontWeight: '600' }]}>
          {daysOverdue === 0 ? 'Due Today' : `${daysOverdue} day${daysOverdue > 1 ? 's' : ''} overdue`}
        </Text>
      </View>
      <TouchableOpacity onPress={onPressCollect} style={[styles.markPaidBtn, { backgroundColor: colors.primary }]}>
        <Text style={styles.markPaidText}>Collect Fee</Text>
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  heroCard: { borderRadius: AppRadius.xxl, padding: AppSpacing.xl, borderWidth: 1 },
  heroHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: AppSpacing.lg },
  heroAccentDot: { width: 8, height: 8, borderRadius: 4 },
  heroLabel: { fontSize: 12, fontWeight: '800', letterSpacing: 1.5 },
  heroRow: { flexDirection: 'row', alignItems: 'flex-start' },
  heroStat: { flex: 1 },
  heroStatLabel: { fontSize: 11, fontWeight: '600', marginBottom: 6 },
  heroStatValue: { fontSize: 17, fontWeight: '800', letterSpacing: -0.3 },
  heroDivider: { width: 1, height: 34, marginHorizontal: AppSpacing.sm },

  metricGrid: { paddingHorizontal: AppSpacing.xl, gap: AppSpacing.md, marginBottom: AppSpacing.xl },
  metricRow: { flexDirection: 'row', gap: AppSpacing.md },
  metricTile: { flex: 1, borderRadius: AppRadius.xxl, padding: AppSpacing.lg, borderWidth: 1 },
  metricIconWrap: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: AppSpacing.sm },
  metricValue: { fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  metricLabel: { fontSize: 12, fontWeight: '600', marginTop: 2 },

  balanceBanner: { flexDirection: 'row', alignItems: 'center', borderRadius: AppRadius.xxl, padding: AppSpacing.lg, borderWidth: 1, gap: AppSpacing.md },
  balanceIconWrap: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  balanceLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  balanceValue: { fontSize: 20, fontWeight: '800', marginTop: 2 },

  chartCard: { borderRadius: AppRadius.xxl, padding: AppSpacing.lg, overflow: 'hidden', borderWidth: 1 },
  chartHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  legendRow: { flexDirection: 'row', gap: AppSpacing.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },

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
