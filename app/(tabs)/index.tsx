import { View, Text, ScrollView, TouchableOpacity, RefreshControl, ActivityIndicator, StyleSheet, Image } from 'react-native';
import { useCallback, useState, memo } from 'react';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { getDashboardStats, DashboardStats } from '../../db/queries';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAppTheme, spacing as AppSpacing, radius as AppRadius } from '../../constants/theme';
import { formatCurrency } from '../../utils/feeCalculations';
import { AppHeader } from '../../components/AppHeader';
import { useSettings } from '../../hooks/useSettings';

const EMPTY_STATS: DashboardStats = {
  totalMembers: 0, activeMembers: 0, dueToday: 0, dueTomorrow: 0,
  overdue: [], recentCollections: [],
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

  // Disabled for MVP - Reserved for Future Version: hasTrendData used by LineChart
  // const hasTrendData = stats.trend.income.some((v) => v > 0) || stats.trend.expenses.some((v) => v > 0);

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
        {/* Metric grid */}
        <View style={styles.metricGrid}>
          <View style={styles.metricRow}>
            <MetricTile icon="people" label="Total Members" value={stats.totalMembers} color={colors.primary} colors={colors} shadow={shadow} />
            <MetricTile icon="error-outline" label="Overdue Members" value={stats.overdue.length} color={colors.overdue} iconColor={colors.overdue} colors={colors} shadow={shadow} />
          </View>
          <View style={styles.metricRow}>
            <MetricTile icon="event" label="Due Today" value={stats.dueToday} color={colors.warning} iconColor={colors.warning} colors={colors} shadow={shadow} />
            <MetricTile icon="date-range" label="Due Tomorrow" value={stats.dueTomorrow} color={colors.primary} iconColor={colors.primary} colors={colors} shadow={shadow} />
          </View>
        </View>

        {/* Today's Collections Section */}
        <View style={styles.remindersSection}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Today&apos;s Collections</Text>
            <TouchableOpacity style={styles.viewAllBtn} onPress={() => router.push('/(tabs)/reports')}>
              <Text style={[styles.viewAllText, { color: colors.primary }]}>View All Payments</Text>
              <MaterialIcons name="arrow-forward" size={14} color={colors.primary} />
            </TouchableOpacity>
          </View>

          {stats.recentCollections.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: colors.surfaceContainerLow, borderWidth: 0, borderColor: colors.border, marginBottom: AppSpacing.xl }]}>
              <Text style={{ fontSize: 24 }}>💸</Text>
              <Text style={[styles.emptyTitle, { color: colors.text, marginTop: 8 }]}>No payments today</Text>
              <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>Collections will appear here.</Text>
            </View>
          ) : (
            <View style={{ marginBottom: AppSpacing.xl }}>
              {stats.recentCollections.map((payment) => (
                <View key={payment.id} style={[styles.reminderCard, { backgroundColor: colors.surfaceContainerLow, borderColor: colors.border, borderWidth: 1, paddingVertical: 12 }, shadow('#000', 0.04, 2)]}>
                  <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: `${colors.primary}15`, alignItems: 'center', justifyContent: 'center', marginRight: AppSpacing.md }}>
                    <MaterialIcons name="payments" size={20} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.memberName, { color: colors.text, fontSize: 15 }]}>{payment.memberName}</Text>
                    <Text style={[styles.dueLabel, { color: colors.textSecondary, fontWeight: '500', fontSize: 12 }]}>
                      {payment.paymentTime.split('T')[1]?.substring(0, 5) || ''}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
                    {formatCurrency(payment.amount, currency)}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Overdue Members Banner */}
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
