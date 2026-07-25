import { View, Text, ScrollView, TouchableOpacity, Alert, StyleSheet, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { db } from '../db/client';
import { members } from '../db/schema';
import { eq } from 'drizzle-orm';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { DateField } from '../components/DatePicker';
import { AppHeader } from '../components/AppHeader';
import { useAppTheme } from '../constants/theme';
import { calculatePayableFee, formatCurrency, fromMinorUnits, planPayment, toMinorUnits, todayStr } from '../utils/feeCalculations';
import { collectFee, PaymentMethod } from '../features/payments/PaymentActions';
import { useSettings } from '../hooks/useSettings';

const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'jazzcash', 'easypaisa'];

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

  useEffect(() => {
    (async () => {
      const rows = await db.select().from(members).where(eq(members.id, Number(memberId)));
      if (rows.length > 0) {
        const m = rows[0];
        setMember(m);
        const payableMinor = calculatePayableFee(m.monthlyFee, m.discountType, m.discountValue);
        // Prefill with exactly what's owed for the next month, after
        // applying any existing banked credit — the owner can still edit it
        // freely (e.g. to pay less, or several months at once).
        const plan = planPayment(m.creditBalance, 0, payableMinor, m.dueDate);
        const due = payableMinor - plan.basePool;
        setAmountReceived(String(Math.max(0, Math.round(fromMinorUnits(due)))));
      }
    })();
  }, [memberId]);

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
  // Live preview — uses the exact same function collectFee() itself calls,
  // so what the owner sees here is guaranteed to match what gets recorded.
  const plan = planPayment(member.creditBalance, amountMinor, payableFee, member.dueDate);
  const stillOwed = plan.monthsCovered === 0 ? Math.max(0, payableFee - plan.newCreditBalance) : 0;

  const onSubmit = async () => {
    const amount = Number(amountReceived);
    if (amount < 0 || Number.isNaN(amount)) {
      Alert.alert('Invalid Amount', 'Enter the amount received.');
      return;
    }
    setSubmitting(true);
    try {
      const { paymentId } = await collectFee({
        memberId: member.id,
        amountReceived: toMinorUnits(amount),
        paymentDate,
        paymentMethod,
        notes: notes || null,
      });
      router.replace(`/receipt/${paymentId}` as any);
    } catch (error) {
      Alert.alert('Failed to Collect Fee', error instanceof Error ? error.message : 'Unexpected error');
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

        <View style={[styles.hintBox, { backgroundColor: `${colors.primary}12`, borderColor: `${colors.primary}30`, borderRadius: radius.md, marginBottom: spacing.lg }]}>
          <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '600' }}>
            Monthly payable fee: {formatCurrency(payableFee, currency)}
            {plan.basePool > 0 ? `\nExisting credit banked: ${formatCurrency(plan.basePool, currency)}` : ''}
          </Text>
        </View>

        <Input
          label={`Amount Received (${currency}) — 0 to apply credit only`}
          keyboardType="numeric"
          value={amountReceived}
          onChangeText={setAmountReceived}
        />

        {/* Live preview — the months/due-date/credit outcome the owner will
            get on submit, computed by the exact same rule collectFee() uses.
            No manual "months paid" or "payment type" picker: both are
            derived from the amount, not chosen — the due date only ever
            advances when the money on the books actually covers it. */}
        <View style={[styles.previewBox, { backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderRadius: radius.md, marginBottom: spacing.md }]}>
          {plan.monthsCovered === 0 ? (
            <Text style={{ color: colors.overdue, fontSize: 12, fontWeight: '700' }}>
              Partial — due date stays {plan.newDueDate}. Still short {formatCurrency(stillOwed, currency)}.
            </Text>
          ) : (
            <Text style={{ color: colors.success, fontSize: 12, fontWeight: '700' }}>
              Covers {plan.monthsCovered} month{plan.monthsCovered > 1 ? 's' : ''} — due date moves to {plan.newDueDate}.
              {plan.newCreditBalance > 0 ? ` ${formatCurrency(plan.newCreditBalance, currency)} banked as credit for next time.` : ''}
            </Text>
          )}
        </View>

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

const styles = StyleSheet.create({
  card: {},
  hintBox: { padding: 10, borderWidth: 1 },
  previewBox: { padding: 10, borderWidth: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
