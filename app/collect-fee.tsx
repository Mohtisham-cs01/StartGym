import { MaterialIcons } from '@expo/vector-icons';
import { eq } from 'drizzle-orm';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AppHeader } from '../components/AppHeader';
import { Button } from '../components/Button';
import { DateField } from '../components/DatePicker';
import { Input } from '../components/Input';
import { useAppTheme } from '../constants/theme';
import { db } from '../db/client';
import { members } from '../db/schema';
import { dialogService } from '../features/dialogs';
import { collectFee, PaymentMethod } from '../features/payments/PaymentActions';
import { useSettings } from '../hooks/useSettings';
import { calculatePayableFee, formatCurrency, fromMinorUnits, addMonths, todayStr, toMinorUnits, daysBetween } from '../utils/feeCalculations';
// Disabled for MVP - Reserved for Future Version: planPayment, splitOverpayment (credit ledger, partial/advance payments)
// import { planPayment, splitOverpayment } from '../utils/feeCalculations';

const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'jazzcash', 'easypaisa'];

// "2026-08-25" -> "25 Aug 2026", for the payment summary — easier to scan
// at a glance than the raw ISO date used elsewhere in the app.
function formatHumanDate(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getDate()} ${d.toLocaleString('en', { month: 'short' })} ${d.getFullYear()}`;
}

export default function CollectFeeScreen() {
  const { memberId } = useLocalSearchParams();
  const router = useRouter();
  const { colors, radius, spacing, shadow } = useAppTheme();
  const { currency } = useSettings();

  const [member, setMember] = useState<any>(null);
  const [amountReceived, setAmountReceived] = useState('');
  const [paymentDate, setPaymentDate] = useState(todayStr());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // Disabled for MVP - Reserved for Future Version: overpaymentHandling state
  // setOverpaymentHandling is used by the commented-out Overpayment Choice Selector UI
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [overpaymentHandling, setOverpaymentHandling] = useState<'bank' | 'return'>('bank');

  // Load member and prefill amount with exactly 1 month's payable fee.
  useEffect(() => {
    (async () => {
      const rows = await db.select().from(members).where(eq(members.id, Number(memberId)));
      if (rows.length > 0) {
        const m = rows[0];
        setMember(m);
        const payableMinor = calculatePayableFee(m.monthlyFee, m.discountType, m.discountValue);
        // MVP: Prefill with exactly 1 month's payable fee — no credit/overdue math.
        setAmountReceived(String(Math.round(fromMinorUnits(payableMinor))));

        // Disabled for MVP - Reserved for Future Version: Multi-month overdue prefill with credit math
        // const daysOverdue = daysBetween(m.dueDate, paymentDate);
        // const owedMonths = daysOverdue <= 0 ? 1 : Math.ceil(daysOverdue / 30);
        // const plan = planPayment(m.creditBalance, 0, payableMinor, m.dueDate);
        // const totalDue = (payableMinor * owedMonths) - plan.basePool;
        // setAmountReceived(String(Math.max(0, Math.round(fromMinorUnits(totalDue)))));
      }
    })();
  }, [memberId]);

  // Disabled for MVP - Reserved for Future Version: fetchedMonths state for multi-month hint display
  // const [fetchedMonths, setFetchedMonths] = useState(1);
  // useEffect(() => {
  //   if (!member) return;
  //   const days = daysBetween(member.dueDate, paymentDate);
  //   setFetchedMonths(days <= 0 ? 1 : Math.ceil(days / 30));
  // }, [member, paymentDate]);

  if (!member) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <Stack.Screen options={{ headerShown: false, presentation: 'modal' }} />
        <AppHeader title="Collect Fee" showBack backIcon="close" />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  const payableFee = calculatePayableFee(member.monthlyFee, member.discountType, member.discountValue);
  const amountMinor = toMinorUnits(Number(amountReceived) || 0);

  // Disabled for MVP - Reserved for Future Version: overpayment, partial payment, advance payment logic
  // const tempEffectiveDate = paymentDate > member.dueDate ? paymentDate : member.dueDate;
  // const { appliedAmount, changeAmount } = splitOverpayment(member.creditBalance, amountMinor, payableFee, tempEffectiveDate);
  // const isOverpayment = changeAmount > 0;
  // const effectiveAmount = isOverpayment && overpaymentHandling === 'return' ? appliedAmount : amountMinor;
  // const effectiveDueDate = paymentDate > member.dueDate ? paymentDate : member.dueDate;
  // const plan = planPayment(member.creditBalance, effectiveAmount, payableFee, effectiveDueDate);
  // const monthsCovered = plan.netMonthsAdvanced;
  // const stillOwed = monthsCovered === 0 ? Math.max(0, payableFee - plan.newCreditBalance) : 0;
  // const showingChange = isOverpayment && overpaymentHandling === 'return';

  // MVP: Simple 1-month cycle — next due date = payment date + 1 month.
  const newDueDatePreview = addMonths(paymentDate, 1);

  // Banner: days between member's due date and today.
  // Positive = member is paying late; negative = paying early.
  const daysFromDueDateToToday = daysBetween(member.dueDate, todayStr());

  const onSubmit = async () => {
    const amount = Number(amountReceived);
    if (amount <= 0 || Number.isNaN(amount)) {
      dialogService.alert({ title: 'Invalid Amount', message: 'Enter the amount received.' });
      return;
    }

    const confirmed = await dialogService.confirm({
      title: 'Confirm',
      message: `Collect ${formatCurrency(amountMinor, currency)}?`,
      confirmText: 'Collect',
    });
    if (!confirmed) return;

    setSubmitting(true);
    try {
      const { paymentId } = await collectFee({
        memberId: member.id,
        amountReceived: toMinorUnits(amount),
        paymentDate,
        paymentMethod,
        notes: notes || null,
        // Disabled for MVP - Reserved for Future Version: overpaymentHandling
        // overpaymentHandling: isOverpayment ? overpaymentHandling : 'bank',
      });
      router.replace(`/receipt/${paymentId}` as any);
    } catch (error) {
      dialogService.error({ title: 'Failed to Collect Fee', message: error instanceof Error ? error.message : 'Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  const Chip = ({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) => (
    <TouchableOpacity
      onPress={onPress}
      style={{
        flex: 1, paddingVertical: 10, alignItems: 'center',
        borderRadius: radius.md,
        backgroundColor: active ? colors.primary : colors.surfaceAlt,
        borderWidth: 1, borderColor: active ? colors.primary : colors.border,
      }}
    >
      <Text style={{ fontWeight: '700', fontSize: 12, color: active ? '#000' : colors.textSecondary, textTransform: 'capitalize' }}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ headerShown: false, presentation: 'modal' }} />
      <AppHeader title="Collect Fee" showBack backIcon="close" />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: spacing.lg }} keyboardShouldPersistTaps="handled">
      <View style={[styles.card, { backgroundColor: colors.card, borderRadius: radius.xxl, borderWidth: 1, borderColor: colors.border, padding: spacing.xl }, shadow('#000', 0.05, 3)]}>
        <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: 4 }}>Collect Fee</Text>
        <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: spacing.xl }}>{member.name} · {member.memberCode}</Text>

        {/* ── Late/Early payment information banner (informational only) ── */}
        {daysFromDueDateToToday > 0 && (
          <View style={[styles.hintBox, { backgroundColor: `${colors.overdue}12`, borderColor: `${colors.overdue}30`, borderRadius: radius.md, marginBottom: spacing.sm }]}>
            <MaterialIcons name="warning" size={15} color={colors.overdue} />
            <Text style={{ color: colors.overdue, fontSize: 12, fontWeight: '600', flex: 1 }}>
              {`This member is paying ${daysFromDueDateToToday} day${daysFromDueDateToToday > 1 ? 's' : ''} late.\nDefault payment date is today. You may change it if needed.`}
            </Text>
          </View>
        )}
        {daysFromDueDateToToday < 0 && (
          <View style={[styles.hintBox, { backgroundColor: `${colors.primary}12`, borderColor: `${colors.primary}30`, borderRadius: radius.md, marginBottom: spacing.sm }]}>
            <MaterialIcons name="info-outline" size={15} color={colors.primary} />
            <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '600', flex: 1 }}>
              {`This member is paying ${Math.abs(daysFromDueDateToToday)} day${Math.abs(daysFromDueDateToToday) > 1 ? 's' : ''} early.`}
            </Text>
          </View>
        )}

        {/* Monthly fee info */}
        <View style={[styles.hintBox, { backgroundColor: `${colors.primary}12`, borderColor: `${colors.primary}30`, borderRadius: radius.md, marginBottom: spacing.lg }]}>
          <MaterialIcons name="payments" size={15} color={colors.primary} />
          <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '600', flex: 1 }}>
            Monthly fee: {formatCurrency(payableFee, currency)}
          </Text>
        </View>

        <Input
          label={`Amount Received (${currency})`}
          keyboardType="numeric"
          value={amountReceived}
          onChangeText={setAmountReceived}
        />

        {/* Disabled for MVP - Reserved for Future Version: Overpayment Choice Selector */}
        {/*
        {isOverpayment && (
          <View style={{ marginBottom: spacing.lg }}>
            <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 }}>
              Extra {formatCurrency(changeAmount, currency)} beyond this month — what should happen to it?
            </Text>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Chip label="Bank as Credit" active={overpaymentHandling === 'bank'} onPress={() => setOverpaymentHandling('bank')} />
              <Chip label="Return Change" active={overpaymentHandling === 'return'} onPress={() => setOverpaymentHandling('return')} />
            </View>
          </View>
        )}
        */}

        {/* Payment Summary — MVP: always 1 month covered */}
        <View style={[styles.summaryCard, { backgroundColor: colors.surfaceContainerLow, borderColor: colors.success, borderRadius: radius.lg, marginBottom: spacing.lg }]}>
          <Text style={[styles.summaryTitle, { color: colors.textSecondary }]}>Payment Summary</Text>
          <SummaryRow icon="check-circle" color={colors.success} label="1 Month Covered" />
          <SummaryRow icon="event" color={colors.primary} label={`Next Due: ${formatHumanDate(newDueDatePreview)}`} />
        </View>

        {/* Disabled for MVP - Reserved for Future Version: Complex live summary (partial/advance/credit) */}
        {/*
        <View style={[styles.summaryCard, { backgroundColor: colors.surfaceContainerLow, borderColor: monthsCovered > 0 ? colors.success : colors.overdue, borderRadius: radius.lg, marginBottom: spacing.lg }]}>
          <Text style={[styles.summaryTitle, { color: colors.textSecondary }]}>Payment Summary</Text>
          <SummaryRow
            icon={monthsCovered > 0 ? 'check-circle' : 'error'}
            color={monthsCovered > 0 ? colors.success : colors.overdue}
            label={monthsCovered > 0 ? `${monthsCovered} Month${monthsCovered > 1 ? 's' : ''} Covered` : 'Partial Payment — Due Date Unchanged'}
          />
          {monthsCovered > 0 && plan.newCreditBalance > 0 && (
            <SummaryRow icon="check-circle" color={colors.success} label={`${formatCurrency(plan.newCreditBalance, currency)} Credit Remaining`} />
          )}
          {monthsCovered === 0 && (
            <SummaryRow icon="error" color={colors.overdue} label={`Still Owes ${formatCurrency(stillOwed, currency)}`} />
          )}
          {showingChange && (
            <SummaryRow icon="check-circle" color={colors.primary} label={`${formatCurrency(changeAmount, currency)} Change Returned`} />
          )}
          <SummaryRow icon="event" color={colors.primary} label={`Next Due: ${formatHumanDate(plan.newDueDate)}`} />
        </View>
        */}

        <DateField label="Payment Date" value={paymentDate} onChange={setPaymentDate} />

        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 }}>Payment Method</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
          {PAYMENT_METHODS.map((m) => (
            <Chip key={m} label={m} active={paymentMethod === m} onPress={() => setPaymentMethod(m)} />
          ))}
        </View>

        <Input label="Notes (Optional)" value={notes} onChangeText={setNotes} multiline style={{ height: 80, paddingTop: 14 }} />

        <Button title="Collect Fee & Generate Receipt" onPress={onSubmit} loading={submitting} style={{ marginTop: 12 }} />
      </View>
      </ScrollView>
    </View>
  );
}

function SummaryRow({ icon, color, label }: { icon: 'check-circle' | 'error' | 'event'; color: string; label: string }) {
  return (
    <View style={styles.summaryRow}>
      <MaterialIcons name={icon} size={16} color={color} />
      <Text style={[styles.summaryRowText, { color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {},
  hintBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, padding: 10, borderWidth: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  summaryCard: { padding: 14, borderWidth: 1.5 },
  summaryTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  summaryRowText: { fontSize: 13, fontWeight: '700' },
});
