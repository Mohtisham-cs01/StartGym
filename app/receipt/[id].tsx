import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { db } from '../../db/client';
import { members, payments, settings } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { MaterialIcons } from '@expo/vector-icons';
import { useAppTheme } from '../../constants/theme';
import { AppHeader } from '../../components/AppHeader';
import { dialogService } from '../../features/dialogs';
import { formatCurrency, monthsCoveredLabel } from '../../utils/feeCalculations';
import { shareReceiptPdf, printReceipt, ReceiptSize, ReceiptData, shareReceiptViaWhatsApp } from '../../utils/receiptPdf';

export default function ReceiptScreen() {
  const { id } = useLocalSearchParams();
  const { colors, radius, spacing, shadow } = useAppTheme();
  const router = useRouter();

  const [payment, setPayment] = useState<any>(null);
  const [gym, setGym] = useState<any>(null);
  const [memberPhone, setMemberPhone] = useState<string>('');
  const [size, setSize] = useState<ReceiptSize>('thermal80');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const p = await db.select().from(payments).where(eq(payments.id, Number(id)));
      const s = await db.select().from(settings).limit(1);
      setPayment(p[0] || null);
      setGym(s[0] || null);
      // Fetch member's phone so WhatsApp share can open the correct chat directly.
      if (p[0]?.memberId) {
        const mRows = await db.select().from(members).where(eq(members.id, p[0].memberId));
        setMemberPhone(mRows[0]?.phone ?? '');
      }
    })();
  }, [id]);

  if (!payment || !gym) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const data: ReceiptData = {
    gymName: gym.gymName,
    receiptNumber: payment.receiptNumber,
    memberName: payment.memberNameAtPayment,
    amount: payment.amount,
    changeGiven: payment.changeGiven,
    monthsPaid: payment.monthsPaid,
    coveredFrom: payment.coveredFrom,
    paymentMethod: payment.paymentMethod,
    paymentType: payment.paymentType,
    balanceAfter: payment.balanceAfter,
    paymentDate: payment.paymentDate,
    currency: gym.currency,
  };

  const period = monthsCoveredLabel(payment.coveredFrom, payment.monthsPaid);
  const balanceLabel = payment.balanceAfter > 0 ? `Due ${formatCurrency(payment.balanceAfter, gym.currency)}` : payment.balanceAfter < 0 ? `Credit ${formatCurrency(-payment.balanceAfter, gym.currency)}` : '0';

  const withBusy = (fn: () => Promise<any>) => async () => {
    setBusy(true);
    try {
      await fn();
    } catch (error) {
      dialogService.error({ title: 'Error', message: error instanceof Error ? error.message : 'Something went wrong.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ headerShown: false }} />
      <AppHeader title="Receipt" showBack backIcon="close" onBackPress={() => router.replace('/(tabs)')} />

      <ScrollView contentContainerStyle={{ padding: spacing.lg }}>
        <View style={[styles.receiptCard, { backgroundColor: colors.card, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border }, shadow('#000', 0.06, 3)]}>
          <Text style={[styles.gymName, { color: colors.text }]}>{gym.gymName}</Text>
          <View style={[styles.divider, { borderColor: colors.border }]} />
          <ReceiptRow label="Receipt No." value={payment.receiptNumber} colors={colors} />
          <ReceiptRow label="Member" value={payment.memberNameAtPayment} colors={colors} />
          <ReceiptRow label="Received" value={formatCurrency(payment.amount, gym.currency)} colors={colors} />
          {payment.changeGiven > 0 && (
            <ReceiptRow label="Change Returned" value={formatCurrency(payment.changeGiven, gym.currency)} colors={colors} />
          )}
          <ReceiptRow label="For" value={period} colors={colors} />
          <ReceiptRow label="Payment" value={payment.paymentMethod} colors={colors} />
          <ReceiptRow label="Type" value={payment.paymentType} colors={colors} />
          <ReceiptRow label="Balance" value={balanceLabel} colors={colors} />
          <ReceiptRow label="Date" value={payment.paymentDate} colors={colors} />
          <View style={[styles.divider, { borderColor: colors.border }]} />
          <Text style={[styles.thankYou, { color: colors.textSecondary }]}>Thank You</Text>
        </View>

        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginTop: spacing.xl, marginBottom: spacing.sm }}>Receipt Size</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.xl }}>
          {(['a4', 'thermal58', 'thermal80'] as ReceiptSize[]).map((s) => (
            <TouchableOpacity
              key={s}
              onPress={() => setSize(s)}
              style={{ flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: radius.md, backgroundColor: size === s ? colors.primary : colors.surfaceAlt, borderWidth: 1, borderColor: size === s ? colors.primary : colors.border }}
            >
              <Text style={{ fontWeight: '700', fontSize: 12, color: size === s ? '#000' : colors.textSecondary }}>
                {s === 'a4' ? 'A4' : s === 'thermal58' ? '58mm' : '80mm'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          disabled={busy}
          onPress={withBusy(() => shareReceiptPdf(data, size))}
          style={[styles.actionBtn, { backgroundColor: colors.primary, borderRadius: radius.lg }]}
        >
          <MaterialIcons name="picture-as-pdf" size={18} color="#000" />
          <Text style={[styles.actionText, { color: '#000' }]}>Share as PDF</Text>
        </TouchableOpacity>

        <TouchableOpacity
          disabled={busy}
          onPress={withBusy(() => printReceipt(data, size))}
          style={[styles.actionBtn, { backgroundColor: colors.surfaceContainerLow, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border }]}
        >
          <MaterialIcons name="print" size={18} color={colors.primary} />
          <Text style={[styles.actionText, { color: colors.text }]}>Print</Text>
        </TouchableOpacity>

        <TouchableOpacity
          disabled={busy}
          onPress={withBusy(() => shareReceiptViaWhatsApp(data, size, memberPhone))}
          style={[styles.actionBtn, { backgroundColor: colors.surfaceContainerLow, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border }]}
        >
          <MaterialIcons name="chat" size={18} color={colors.primary} />
          <Text style={[styles.actionText, { color: colors.text }]}>Share via WhatsApp</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

function ReceiptRow({ label, value, colors }: { label: string; value: string; colors: any }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
      <Text style={{ color: colors.textSecondary, fontSize: 13, textTransform: 'capitalize' }}>{label}</Text>
      <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700', textTransform: 'capitalize' }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  receiptCard: { padding: 24 },
  gymName: { fontSize: 20, fontWeight: '900', textAlign: 'center' },
  divider: { borderTopWidth: 1, borderStyle: 'dashed', marginVertical: 12 },
  thankYou: { textAlign: 'center', fontWeight: '700', marginTop: 4 },
  actionBtn: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: 14, marginBottom: 12 },
  actionText: { fontWeight: '800', fontSize: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
