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
import { calculatePayableFee, formatCurrency, fromMinorUnits, toMinorUnits, todayStr } from '../utils/feeCalculations';
import { collectFee, PaymentMethod, PaymentType } from '../features/payments/PaymentActions';
import { useSettings } from '../hooks/useSettings';

const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'jazzcash', 'easypaisa'];
const PAYMENT_TYPES: PaymentType[] = ['full', 'partial', 'advance'];

export default function CollectFeeScreen() {
  const { memberId } = useLocalSearchParams();
  const router = useRouter();
  const { colors, radius, spacing, shadow } = useAppTheme();
  const { currency } = useSettings();

  const [member, setMember] = useState<any>(null);
  const [amountReceived, setAmountReceived] = useState('');
  const [monthsPaid, setMonthsPaid] = useState('1');
  const [paymentDate, setPaymentDate] = useState(todayStr());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [paymentType, setPaymentType] = useState<PaymentType>('full');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    (async () => {
      const rows = await db.select().from(members).where(eq(members.id, Number(memberId)));
      if (rows.length > 0) {
        const m = rows[0];
        setMember(m);
        const payableMinor = calculatePayableFee(m.monthlyFee, m.discountType, m.discountValue);
        // Prefill with what's actually owed for one month, including any
        // existing balance — not just the flat monthly fee — so the owner
        // doesn't under-collect from a member who was short last time.
        const dueMinor = payableMinor - m.creditBalance;
        setAmountReceived(String(Math.max(0, Math.round(fromMinorUnits(dueMinor)))));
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
  const expected = payableFee * (Number(monthsPaid) || 0);
  // What's actually owed once the member's existing credit/debt is applied —
  // matches the same `due` math collectFee() itself uses (PaymentActions.ts).
  const due = expected - member.creditBalance;

  const onSubmit = async () => {
    const amount = Number(amountReceived);
    const months = Number(monthsPaid);
    if (!amount || amount <= 0) {
      Alert.alert('Invalid Amount', 'Enter the amount received.');
      return;
    }
    if (!months || months <= 0) {
      Alert.alert('Invalid Months', 'Enter how many months this payment covers.');
      return;
    }
    setSubmitting(true);
    try {
      const { paymentId } = await collectFee({
        memberId: member.id,
        amountReceived: toMinorUnits(amount),
        monthsPaid: months,
        paymentDate,
        paymentMethod,
        paymentType,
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
            Monthly payable fee: {formatCurrency(payableFee, currency)}{'\n'}Expected for {monthsPaid || 0} month(s): {formatCurrency(expected, currency)}
            {member.creditBalance !== 0 ? `\nCurrent ${member.creditBalance > 0 ? 'credit' : 'balance due'}: ${formatCurrency(Math.abs(member.creditBalance), currency)}` : ''}
            {member.creditBalance !== 0 ? `\nTotal due now (incl. balance): ${formatCurrency(Math.max(0, due), currency)}` : ''}
          </Text>
        </View>

        <Input label={`Amount Received (${currency})`} keyboardType="numeric" value={amountReceived} onChangeText={setAmountReceived} />

        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 }}>Months Paid</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm }}>
          {['1', '2', '3', '6', '12'].map((m) => (
            <Chip key={m} label={m} active={monthsPaid === m} onPress={() => setMonthsPaid(m)} />
          ))}
        </View>
        <Input keyboardType="numeric" value={monthsPaid} onChangeText={setMonthsPaid} placeholder="Custom months" />

        <DateField label="Payment Date" value={paymentDate} onChange={setPaymentDate} />

        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 }}>Payment Method</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
          {PAYMENT_METHODS.map((m) => (
            <Chip key={m} label={m} active={paymentMethod === m} onPress={() => setPaymentMethod(m)} />
          ))}
        </View>

        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 }}>Payment Type</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
          {PAYMENT_TYPES.map((t) => (
            <Chip key={t} label={t} active={paymentType === t} onPress={() => setPaymentType(t)} />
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
