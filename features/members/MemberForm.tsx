import { View, ScrollView, Text, TouchableOpacity, Image, StyleSheet, KeyboardAvoidingView, Platform, Switch } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { DateField } from '../../components/DatePicker';
import { db, refreshDatabase } from '../../db/client';
import { members } from '../../db/schema';
import { generateMemberCode } from '../../db/idGenerators';
import { logActivity } from '../../db/activityLog';
import { useRouter } from 'expo-router';
import { pickMemberPhoto } from '../../utils/imagePicker';
import { MaterialIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { useAppTheme } from '../../constants/theme';
import { addMonths, calculatePayableFee, formatCurrency, fromMinorUnits, planPayment, splitOverpayment, toMinorUnits } from '../../utils/feeCalculations';
import type { DiscountType } from '../../utils/feeCalculations';
import { useSettings } from '../../hooks/useSettings';
import { dialogService } from '../dialogs';
import { collectFee, PaymentMethod } from '../payments/PaymentActions';

const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'jazzcash', 'easypaisa'];

const memberSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  phone: z.string()
    .min(9, 'Phone must be at least 9 digits')
    .max(11, 'Phone cannot exceed 11 digits')
    .regex(/^\d+$/, 'Phone must contain only digits'),
  address: z.string().optional(),
  monthlyFee: z.string().min(1, 'Monthly fee is required'),
  joinDate: z.string().min(1, 'Joining date is required'),
  discountValue: z.string().optional(),
  notes: z.string().optional(),
});

type MemberFormData = z.infer<typeof memberSchema>;

// ─── Main Form ───────────────────────────────────────────────────────────────
export function MemberForm() {
  const router = useRouter();
  const { colors, radius, spacing, shadow } = useAppTheme();
  const { settings: gymSettings, currency } = useSettings();
  const insets = useSafeAreaInsets();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [discountType, setDiscountType] = useState<DiscountType>('none');
  const scrollRef = useRef<ScrollView>(null);

  // Optional: collect the member's first payment right at signup instead of
  // just scheduling their due date. Off by default so adding a member never
  // requires cash to be handled in the same step.
  const [collectNow, setCollectNow] = useState(false);
  const [firstPaymentAmount, setFirstPaymentAmount] = useState('');
  const [firstPaymentMethod, setFirstPaymentMethod] = useState<PaymentMethod>('cash');
  const [overpaymentHandling, setOverpaymentHandling] = useState<'bank' | 'return'>('bank');

  const { control, handleSubmit, setValue, watch, formState: { errors, isSubmitting } } = useForm<MemberFormData>({
    resolver: zodResolver(memberSchema),
    defaultValues: {
      name: '',
      phone: '',
      address: '',
      monthlyFee: '',
      joinDate: new Date().toISOString().split('T')[0],
      discountValue: '',
      notes: '',
    }
  });

  const joinDate = watch('joinDate');
  const monthlyFee = watch('monthlyFee');
  const discountValue = watch('discountValue');

  // Prefill from the gym-wide default fee set in Settings, once, as soon as
  // it loads — the owner can still freely change it for this member (e.g. a
  // custom-rate or discounted member); this only saves retyping the common
  // case.
  const didPrefillFee = useRef(false);
  useEffect(() => {
    if (didPrefillFee.current || !gymSettings || !gymSettings.defaultMonthlyFee) return;
    didPrefillFee.current = true;
    setValue('monthlyFee', String(fromMinorUnits(gymSettings.defaultMonthlyFee)));
  }, [gymSettings, setValue]);

  // Computed in minor units via the same helper production code uses, so the
  // preview always matches what will actually be stored.
  const payableFeeMinor = (() => {
    const feeMinor = toMinorUnits(Number(monthlyFee) || 0);
    const discMinor = discountType === 'flat' ? toMinorUnits(Number(discountValue) || 0) : Number(discountValue) || 0;
    return calculatePayableFee(feeMinor, discountType, discMinor);
  })();

  // Prefill the first-payment amount with exactly one month's payable fee as
  // soon as the section is opened, same idea as Collect Fee's prefill — the
  // owner can still edit it (partial or advance payment).
  useEffect(() => {
    if (collectNow && !firstPaymentAmount && payableFeeMinor > 0) {
      setFirstPaymentAmount(String(fromMinorUnits(payableFeeMinor)));
    }
  }, [collectNow, payableFeeMinor, firstPaymentAmount]);

  const firstPaymentMinor = toMinorUnits(Number(firstPaymentAmount) || 0);
  const projectedDueDate = addMonths(joinDate || new Date().toISOString().split('T')[0], 1);
  // New member always starts with 0 existing credit — same planPayment()
  // production code uses, so this preview matches what actually gets saved.
  const { appliedAmount: firstAppliedAmount, changeAmount: firstChangeAmount } =
    splitOverpayment(0, firstPaymentMinor, payableFeeMinor, projectedDueDate);
  const isFirstOverpayment = firstChangeAmount > 0;
  const firstEffectiveAmount = isFirstOverpayment && overpaymentHandling === 'return' ? firstAppliedAmount : firstPaymentMinor;
  const firstPlan = payableFeeMinor > 0
    ? planPayment(0, firstEffectiveAmount, payableFeeMinor, projectedDueDate)
    : null;

  const pickImage = async () => {
    const uri = await pickMemberPhoto();
    if (uri) setPhotoUri(uri);
  };

  const onSubmit = async (data: MemberFormData) => {
    try {
      const dueDate = addMonths(data.joinDate, 1);
      const memberCode = await generateMemberCode();

      const insertResult = await db.insert(members).values({
        memberCode,
        name: data.name,
        phone: data.phone,
        address: data.address || null,
        joinDate: data.joinDate,
        monthlyFee: toMinorUnits(Number(data.monthlyFee)),
        discountType,
        discountValue: discountType === 'flat' ? toMinorUnits(Number(data.discountValue) || 0) : Math.round(Number(data.discountValue) || 0),
        dueDate,
        status: 'active',
        isArchived: false,
        notes: data.notes || null,
        photoUri,
      }).returning({ id: members.id });

      const memberId = insertResult[0].id;
      await logActivity('member_added', `${data.name} (${memberCode}) added`, 'member', memberId);

      // The member is already saved at this point — a failure collecting the
      // first payment is a separate, lesser problem (they can still collect
      // it normally from the member's profile afterward), so it gets its own
      // catch instead of surfacing as "Failed to Add Member".
      if (collectNow && firstPaymentMinor > 0) {
        try {
          const { paymentId } = await collectFee({
            memberId,
            amountReceived: firstPaymentMinor,
            paymentDate: data.joinDate,
            paymentMethod: firstPaymentMethod,
            overpaymentHandling: isFirstOverpayment ? overpaymentHandling : 'bank',
          });
          refreshDatabase();
          router.replace(`/receipt/${paymentId}` as any);
          return;
        } catch (paymentError) {
          console.error(paymentError);
          refreshDatabase();
          dialogService.error({
            title: 'Member Added, Payment Failed',
            message: `${data.name} was added, but the first payment could not be recorded (${paymentError instanceof Error ? paymentError.message : 'unexpected error'}). Collect it from their profile instead.`,
          });
          router.back();
          return;
        }
      }

      refreshDatabase();
      router.back();
    } catch (error) {
      console.error(error);
      dialogService.error({ title: 'Failed to Add Member', message: error instanceof Error ? error.message : 'An unexpected error occurred.' });
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
    <ScrollView
      ref={scrollRef}
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: insets.bottom + 24 }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={[styles.card, { backgroundColor: colors.card, borderRadius: radius.xxl, borderWidth: 1, borderColor: colors.border }, shadow('#000', 0.05, 3)]}>

        <View style={styles.photoContainer}>
          <TouchableOpacity onPress={pickImage} style={[styles.photoBtn, { backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }]}>
            {photoUri
              ? <Image source={{ uri: photoUri }} style={styles.photoImg} />
              : <MaterialIcons name="add-a-photo" size={32} color={colors.textSecondary} />}
          </TouchableOpacity>
          <Text style={[styles.photoLabel, { color: colors.textSecondary }]}>Add Photo (Optional)</Text>
        </View>

        <Controller control={control} name="name"
          render={({ field: { onChange, value } }) => (
            <Input label="Full Name" placeholder="Ali Raza" value={value} onChangeText={onChange} error={errors.name?.message} />
          )}
        />
        <Controller control={control} name="phone"
          render={({ field: { onChange, value } }) => (
            <Input
              label="Phone Number (Required)"
              placeholder="03001234567"
              keyboardType="phone-pad"
              value={value}
              onChangeText={(text) => onChange(text.replace(/[^0-9]/g, ''))}
              error={errors.phone?.message}
              maxLength={11}
            />
          )}
        />
        <Controller control={control} name="address"
          render={({ field: { onChange, value } }) => (
            <Input label="Address (Optional)" placeholder="Street, City" value={value} onChangeText={onChange} error={errors.address?.message} />
          )}
        />

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <Controller control={control} name="monthlyFee"
          render={({ field: { onChange, value } }) => (
            <Input label={`Monthly Fee (${currency})`} placeholder="5000" keyboardType="numeric" value={value ? value.toString() : ''} onChangeText={onChange} error={errors.monthlyFee?.message} />
          )}
        />

        {/* Disabled for MVP - Reserved for Future Version: Member Discount UI */}
        {/*
        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6, marginLeft: 2 }}>Discount</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
          {(['none', 'flat', 'percent'] as DiscountType[]).map((type) => {
            const active = discountType === type;
            return (
              <TouchableOpacity
                key={type}
                onPress={() => setDiscountType(type)}
                style={{
                  flex: 1, paddingVertical: 10, alignItems: 'center',
                  borderRadius: radius.md,
                  backgroundColor: active ? colors.primary : colors.surfaceAlt,
                  borderWidth: 1, borderColor: active ? colors.primary : colors.border,
                }}
              >
                <Text style={{ fontWeight: '700', fontSize: 12, color: active ? '#000' : colors.textSecondary }}>
                  {type === 'none' ? 'No Discount' : type === 'flat' ? `Flat (${currency})` : 'Percent (%)'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {discountType !== 'none' && (
          <Controller control={control} name="discountValue"
            render={({ field: { onChange, value } }) => (
              <Input
                label={discountType === 'flat' ? `Discount Amount (${currency})` : 'Discount (%)'}
                placeholder={discountType === 'flat' ? '500' : '10'}
                keyboardType="numeric"
                value={value}
                onChangeText={onChange}
              />
            )}
          />
        )}

        {Number(monthlyFee) > 0 && (
          <View style={[styles.hintBox, { backgroundColor: `${colors.primary}12`, borderColor: `${colors.primary}30`, borderRadius: radius.md, marginBottom: spacing.lg }]}>
            <MaterialIcons name="payments" size={15} color={colors.primary} />
            <Text style={[styles.hintText, { color: colors.primary }]}>
              Payable Fee: {formatCurrency(payableFeeMinor, currency)}
            </Text>
          </View>
        )}
        */}

        <DateField
          label="Joining Date"
          value={joinDate}
          onChange={(date) => setValue('joinDate', date, { shouldValidate: true })}
          error={errors.joinDate?.message}
        />

        <Controller control={control} name="notes"
          render={({ field: { onChange, value } }) => (
            <Input
              label="Notes (Optional)"
              placeholder="Additional details..."
              value={value}
              onChangeText={onChange}
              multiline
              style={{ height: 90, paddingTop: 14 }}
              onFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 150)}
            />
          )}
        />

        {!collectNow && (
          <View style={[styles.hintBox, { backgroundColor: `${colors.primary}12`, borderColor: `${colors.primary}30`, borderRadius: radius.md }]}>
            <MaterialIcons name="info-outline" size={15} color={colors.primary} />
            <Text style={[styles.hintText, { color: colors.primary }]}>
              First fee will be due exactly 1 month after the joining date.
            </Text>
          </View>
        )}

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.lg, marginBottom: collectNow ? spacing.md : 0 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>Collect First Payment Now</Text>
            <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 2 }}>Optional — record a payment right away instead of just scheduling the due date</Text>
          </View>
          <Switch value={collectNow} onValueChange={setCollectNow} trackColor={{ true: colors.primary }} />
        </View>

        {collectNow && (
          <View>
            <Input
              label={`Amount Received (${currency})`}
              keyboardType="numeric"
              value={firstPaymentAmount}
              onChangeText={setFirstPaymentAmount}
            />

            <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 }}>Payment Method</Text>
            <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
              {PAYMENT_METHODS.map((m) => {
                const active = firstPaymentMethod === m;
                return (
                  <TouchableOpacity
                    key={m}
                    onPress={() => setFirstPaymentMethod(m)}
                    style={{
                      flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: radius.md,
                      backgroundColor: active ? colors.primary : colors.surfaceAlt,
                      borderWidth: 1, borderColor: active ? colors.primary : colors.border,
                    }}
                  >
                    <Text style={{ fontWeight: '700', fontSize: 12, color: active ? '#000' : colors.textSecondary, textTransform: 'capitalize' }}>{m}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {isFirstOverpayment && (
              <View style={{ marginBottom: spacing.md }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 }}>
                  Extra {formatCurrency(firstChangeAmount, currency)} beyond this month — what should happen to it?
                </Text>
                <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                  <TouchableOpacity
                    onPress={() => setOverpaymentHandling('bank')}
                    style={{ flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: radius.md, backgroundColor: overpaymentHandling === 'bank' ? colors.primary : colors.surfaceAlt, borderWidth: 1, borderColor: overpaymentHandling === 'bank' ? colors.primary : colors.border }}
                  >
                    <Text style={{ fontWeight: '700', fontSize: 12, color: overpaymentHandling === 'bank' ? '#000' : colors.textSecondary }}>Bank as Credit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setOverpaymentHandling('return')}
                    style={{ flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: radius.md, backgroundColor: overpaymentHandling === 'return' ? colors.primary : colors.surfaceAlt, borderWidth: 1, borderColor: overpaymentHandling === 'return' ? colors.primary : colors.border }}
                  >
                    <Text style={{ fontWeight: '700', fontSize: 12, color: overpaymentHandling === 'return' ? '#000' : colors.textSecondary }}>Return Change</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {firstPlan && firstPaymentMinor > 0 && (
              <View style={[styles.summaryCard, { backgroundColor: colors.surfaceContainerLow, borderColor: firstPlan.netMonthsAdvanced > 0 ? colors.success : colors.overdue, borderRadius: radius.lg, marginBottom: spacing.lg }]}>
                <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase', color: colors.textSecondary, marginBottom: 8 }}>Payment Summary</Text>
                <SummaryLine
                  icon={firstPlan.netMonthsAdvanced > 0 ? 'check-circle' : 'error'}
                  color={firstPlan.netMonthsAdvanced > 0 ? colors.success : colors.overdue}
                  label={firstPlan.netMonthsAdvanced > 0 ? `${firstPlan.netMonthsAdvanced} Month${firstPlan.netMonthsAdvanced > 1 ? 's' : ''} Covered` : 'Partial Payment'}
                />
                {firstPlan.netMonthsAdvanced > 0 && firstPlan.newCreditBalance > 0 && (
                  <SummaryLine icon="check-circle" color={colors.success} label={`${formatCurrency(firstPlan.newCreditBalance, currency)} Credit Remaining`} />
                )}
                {isFirstOverpayment && overpaymentHandling === 'return' && (
                  <SummaryLine icon="check-circle" color={colors.primary} label={`${formatCurrency(firstChangeAmount, currency)} Change Returned`} />
                )}
                <SummaryLine icon="event" color={colors.primary} label={`Next Due: ${firstPlan.newDueDate}`} />
              </View>
            )}
          </View>
        )}

        <Button title={collectNow && firstPaymentMinor > 0 ? 'Save Member & Collect Payment' : 'Save Member'} onPress={handleSubmit(onSubmit)} loading={isSubmitting} style={{ marginTop: 12, marginBottom: 12 }} />
      </View>
    </ScrollView>
    </KeyboardAvoidingView>
  );
}

function SummaryLine({ icon, color, label }: { icon: 'check-circle' | 'error' | 'event'; color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
      <MaterialIcons name={icon} size={16} color={color} />
      <Text style={{ fontSize: 13, fontWeight: '700', color }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  summaryCard: { padding: 14, borderWidth: 1.5 },
  card: { padding: 20 },
  photoContainer: { alignItems: 'center', marginBottom: 24, marginTop: 8 },
  photoBtn: { width: 100, height: 100, borderRadius: 50, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photoImg: { width: '100%', height: '100%' },
  photoLabel: { marginTop: 12, fontSize: 13, fontWeight: '500' },
  divider: { height: 1, marginVertical: 16 },
  hintBox: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10, borderWidth: 1, marginBottom: 4 },
  hintText: { fontSize: 12, fontWeight: '500', flex: 1 },
});
