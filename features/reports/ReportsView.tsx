// Disabled for MVP - Reserved for Future Version
// import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
// import { MaterialIcons } from '@expo/vector-icons';
// import { memo, useCallback } from 'react';
// import { useAppTheme } from '../../constants/theme';
// import { formatCurrency } from '../../utils/feeCalculations';
// import { useSettings } from '../../hooks/useSettings';
// import { useLiveQuery } from '../../hooks/useLiveQuery';
// import { getReportsStats, ReportsStats } from '../../db/queries';

// const EMPTY_STATS: ReportsStats = {
//   monthlyIncome: 0, monthlyExpenses: 0, profit: 0, pendingBalance: 0,
//   newMembers: 0, inactiveMembers: 0, collectedFees: 0, overdueMembers: 0,
//   cashFlow: { today: 0, week: 0, month: 0 },
// };

// export function ReportsView() {
//   const { colors, spacing, shadow } = useAppTheme();
//   const { currency } = useSettings();

//   const fetchStats = useCallback(() => getReportsStats(), []);
//   const { data, loading } = useLiveQuery(fetchStats);
//   const stats = data ?? EMPTY_STATS;

//   if (loading) {
//     return (
//       <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
//         <ActivityIndicator size="large" color={colors.primary} />
//       </View>
//     );
//   }

//   return (
//     <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: spacing.xl, paddingBottom: 120 }}>
//       <Text style={[styles.sectionTitle, { color: colors.text }]}>This Month</Text>
//       <View style={styles.grid}>
//         <StatTile icon="trending-up" label="Income" value={formatCurrency(stats.monthlyIncome, currency)} color={colors.primary} colors={colors} shadow={shadow} />
//         <StatTile icon="trending-down" label="Expenses" value={formatCurrency(stats.monthlyExpenses, currency)} color={colors.danger} colors={colors} shadow={shadow} />
//         <StatTile icon="account-balance" label="Profit" value={formatCurrency(stats.profit, currency)} color={colors.primary} colors={colors} shadow={shadow} />
//         <StatTile icon="account-balance-wallet" label="Pending Balance" value={formatCurrency(stats.pendingBalance, currency)} color={colors.warning} colors={colors} shadow={shadow} />
//         <StatTile icon="person-add" label="New Members" value={String(stats.newMembers)} color={colors.primary} colors={colors} shadow={shadow} />
//         <StatTile icon="person-off" label="Inactive Members" value={String(stats.inactiveMembers)} color={colors.textMuted} colors={colors} shadow={shadow} />
//         <StatTile icon="receipt-long" label="Collected Fees" value={String(stats.collectedFees)} color={colors.primary} colors={colors} shadow={shadow} />
//         <StatTile icon="error" label="Overdue Members" value={String(stats.overdueMembers)} color={colors.danger} colors={colors} shadow={shadow} />
//       </View>

//       <Text style={[styles.sectionTitle, { color: colors.text, marginTop: spacing.xl }]}>Cash Flow</Text>
//       <View style={styles.grid}>
//         <StatTile icon="today" label="Today" value={formatCurrency(stats.cashFlow.today, currency)} color={colors.primary} colors={colors} shadow={shadow} />
//         <StatTile icon="date-range" label="This Week" value={formatCurrency(stats.cashFlow.week, currency)} color={colors.primary} colors={colors} shadow={shadow} />
//         <StatTile icon="calendar-month" label="This Month" value={formatCurrency(stats.cashFlow.month, currency)} color={colors.primary} colors={colors} shadow={shadow} />
//       </View>
//     </ScrollView>
//   );
// }

// const StatTile = memo(function StatTile({ icon, label, value, color, colors, shadow }: { icon: any; label: string; value: string; color: string; colors: any; shadow: any }) {
//   return (
//     <View style={[styles.tile, { backgroundColor: colors.surfaceContainerLow, borderLeftColor: color, borderLeftWidth: 4 }, shadow('#000', 0.06, 2)]}>
//       <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
//         <Text style={[styles.tileLabel, { color: colors.textSecondary }]}>{label}</Text>
//         <MaterialIcons name={icon} size={18} color={color} />
//       </View>
//       <Text style={[styles.tileValue, { color: colors.text }]} numberOfLines={1}>{value}</Text>
//     </View>
//   );
// });

// const styles = StyleSheet.create({
//   sectionTitle: { fontSize: 18, fontWeight: '800', marginBottom: 12 },
//   grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
//   tile: { width: '47%', borderRadius: 20, padding: 16 },
//   tileLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase' },
//   tileValue: { fontSize: 18, fontWeight: '800', marginTop: 8 },
// });
