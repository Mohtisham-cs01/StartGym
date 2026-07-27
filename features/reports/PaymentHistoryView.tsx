import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TextInput, TouchableOpacity, Modal } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { useAppTheme } from '../../constants/theme';
import { formatCurrency, todayStr } from '../../utils/feeCalculations';
import { useSettings } from '../../hooks/useSettings';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { getPaymentHistory, DateFilter, PaymentHistoryResult } from '../../db/queries';
import { AppHeader } from '../../components/AppHeader';
import { DatePickerModal } from '../../components/DatePicker';

const EMPTY_RESULT: PaymentHistoryResult = {
  totalAmount: 0,
  payments: [],
};

const FILTER_OPTIONS: { label: string; value: DateFilter }[] = [
  { label: 'Today', value: 'today' },
  { label: 'Yesterday', value: 'yesterday' },
  { label: 'This Week', value: 'this_week' },
  { label: 'This Month', value: 'this_month' },
  { label: 'Custom', value: 'custom' },
];

export function PaymentHistoryView() {
  const { colors, spacing, radius, shadow } = useAppTheme();
  const { currency } = useSettings();
  const router = useRouter();

  const [dateFilter, setDateFilter] = useState<DateFilter>('this_month');
  const [searchQuery, setSearchQuery] = useState('');
  
  const today = todayStr();
  const [customStartDate, setCustomStartDate] = useState(today);
  const [customEndDate, setCustomEndDate] = useState(today);
  
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const [showFilterSheet, setShowFilterSheet] = useState(false);

  const fetchHistory = useCallback(() => 
    getPaymentHistory(dateFilter, customStartDate, customEndDate, searchQuery), 
  [dateFilter, customStartDate, customEndDate, searchQuery]);
  
  const { data, loading } = useLiveQuery(fetchHistory);
  const result = data ?? EMPTY_RESULT;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader title="Payment History" showBack />
      {/* Search & Filter Button */}
      <View style={{ padding: spacing.lg, paddingBottom: 0, flexDirection: 'row', gap: 8 }}>
        <View style={[styles.searchBox, { flex: 1, backgroundColor: colors.surfaceContainerLow, borderColor: colors.border }]}>
          <MaterialIcons name="search" size={20} color={colors.textMuted} style={{ marginLeft: 12 }} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search name, code, or receipt..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={{ padding: 12 }}>
              <MaterialIcons name="close" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity 
          onPress={() => setShowFilterSheet(true)}
          style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surfaceContainerLow, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
        >
          <MaterialIcons name="filter-list" size={20} color={colors.text} />
          {dateFilter !== 'this_month' && (
            <View style={{ position: 'absolute', top: 10, right: 10, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary }} />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}>
        <View style={[styles.totalCard, { backgroundColor: colors.primary, borderRadius: radius.xl }, shadow(colors.primary, 0.3, 8)]}>
          <Text style={{ color: colors.onPrimary, fontSize: 12, fontWeight: '700', opacity: 0.9 }}>TOTAL COLLECTED</Text>
          <Text style={{ color: colors.onPrimary, fontSize: 26, fontWeight: '800', marginTop: 2 }}>
            {formatCurrency(result.totalAmount, currency)}
          </Text>
          <MaterialIcons name="account-balance-wallet" size={48} color={colors.onPrimary} style={styles.totalIconBg} />
        </View>

        <Text style={[styles.sectionTitle, { color: colors.text, marginTop: spacing.xl, marginBottom: spacing.md }]}>
          {result.payments.length} Payments Found
        </Text>

        {loading && !data ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: spacing.xl }} />
        ) : result.payments.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: colors.surfaceContainerLow, borderColor: colors.border }]}>
            <MaterialIcons name="receipt-long" size={32} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>No payments found</Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>Try adjusting your filters or search.</Text>
          </View>
        ) : (
          result.payments.map((p) => (
            <TouchableOpacity 
              key={p.id} 
              activeOpacity={0.7}
              onPress={() => router.push(`/receipt/${p.id}`)}
              style={[styles.paymentCard, { backgroundColor: colors.surfaceContainerLow, borderColor: colors.border, borderRadius: radius.lg }]}
            >
              <View style={styles.paymentHeader}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16 }}>{p.memberName}</Text>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16 }}>{formatCurrency(p.amount, currency)}</Text>
              </View>
              <View style={styles.paymentDetails}>
                <View>
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{p.paymentDate} • {p.paymentMethod.toUpperCase()}</Text>
                  {p.memberCode && <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>{p.memberCode}</Text>}
                </View>
                <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '600' }}>#{p.receiptNumber}</Text>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      <DatePickerModal
        visible={showStartPicker}
        value={customStartDate}
        title="Start Date"
        onConfirm={setCustomStartDate}
        onClose={() => setShowStartPicker(false)}
      />
      
      <DatePickerModal
        visible={showEndPicker}
        value={customEndDate}
        title="End Date"
        onConfirm={setCustomEndDate}
        onClose={() => setShowEndPicker(false)}
      />

      {/* Filter Bottom Sheet Modal */}
      <Modal visible={showFilterSheet} animationType="slide" transparent onRequestClose={() => setShowFilterSheet(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <TouchableOpacity style={{ flex: 1 }} onPress={() => setShowFilterSheet(false)} />
          <View style={{ backgroundColor: colors.card, borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl, padding: spacing.xl, paddingBottom: spacing.xxxl }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.lg }}>
              <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>Filter By Date</Text>
              <TouchableOpacity onPress={() => setShowFilterSheet(false)}>
                <MaterialIcons name="close" size={24} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.lg }}>
              {FILTER_OPTIONS.map((opt) => {
                const isActive = dateFilter === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => {
                      setDateFilter(opt.value);
                      if (opt.value !== 'custom') setShowFilterSheet(false);
                    }}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: isActive ? colors.primary : colors.surfaceContainerLow,
                        borderColor: isActive ? colors.primary : colors.border,
                        paddingVertical: 12,
                        paddingHorizontal: 20,
                      }
                    ]}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '600', color: isActive ? colors.onPrimary : colors.text }}>{opt.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            
            {dateFilter === 'custom' && (
              <View style={{ gap: 12 }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary }}>Custom Date Range</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <TouchableOpacity 
                    style={[styles.customDateBtn, { backgroundColor: colors.surfaceContainerLow, borderColor: colors.border, height: 48 }]}
                    onPress={() => setShowStartPicker(true)}
                  >
                    <MaterialIcons name="event" size={18} color={colors.textMuted} />
                    <Text style={{ color: colors.text, fontSize: 14, fontWeight: '500' }}>{customStartDate}</Text>
                  </TouchableOpacity>
                  <Text style={{ color: colors.textMuted }}>to</Text>
                  <TouchableOpacity 
                    style={[styles.customDateBtn, { backgroundColor: colors.surfaceContainerLow, borderColor: colors.border, height: 48 }]}
                    onPress={() => setShowEndPicker(true)}
                  >
                    <MaterialIcons name="event" size={18} color={colors.textMuted} />
                    <Text style={{ color: colors.text, fontSize: 14, fontWeight: '500' }}>{customEndDate}</Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity 
                  style={{ backgroundColor: colors.primary, borderRadius: radius.xl, padding: 16, alignItems: 'center', marginTop: 12 }}
                  onPress={() => setShowFilterSheet(false)}
                >
                  <Text style={{ color: colors.onPrimary, fontSize: 16, fontWeight: '700' }}>Apply Custom Dates</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  searchBox: { flexDirection: 'row', alignItems: 'center', height: 44, borderRadius: 22, borderWidth: 1 },
  searchInput: { flex: 1, paddingHorizontal: 8, fontSize: 14 },
  filterChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  customDateBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 40, borderRadius: 8, borderWidth: 1 },
  
  totalCard: { padding: 16, overflow: 'hidden', position: 'relative' },
  totalIconBg: { position: 'absolute', right: -10, bottom: -10, opacity: 0.2, transform: [{ scale: 1.5 }] },
  
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  
  paymentCard: { padding: 16, borderWidth: 1, marginBottom: 12 },
  paymentHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  paymentDetails: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },

  emptyCard: { padding: 32, alignItems: 'center', borderRadius: 16, borderWidth: 1, borderStyle: 'dashed' },
  emptyTitle: { fontSize: 16, fontWeight: '700', marginTop: 12, marginBottom: 4 },
  emptySubtitle: { fontSize: 13 },
});
