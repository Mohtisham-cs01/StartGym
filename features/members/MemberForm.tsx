import { View, ScrollView, Text, TouchableOpacity, Image, StyleSheet, Alert } from 'react-native';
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
import { useState } from 'react';
import { useAppTheme } from '../../constants/theme';
import { addMonths, calculatePayableFee, formatCurrency, toMinorUnits } from '../../utils/feeCalculations';
import type { DiscountType } from '../../utils/feeCalculations';
import { useSettings } from '../../hooks/useSettings';

const memberSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  phone: z.string().min(1, 'Phone is required'),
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
  const { currency } = useSettings();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [discountType, setDiscountType] = useState<DiscountType>('none');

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

  // Computed in minor units via the same helper production code uses, so the
  // preview always matches what will actually be stored.
  const payableFeeMinor = (() => {
    const feeMinor = toMinorUnits(Number(monthlyFee) || 0);
    const discMinor = discountType === 'flat' ? toMinorUnits(Number(discountValue) || 0) : Number(discountValue) || 0;
    return calculatePayableFee(feeMinor, discountType, discMinor);
  })();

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

      await logActivity('member_added', `${data.name} (${memberCode}) added`, 'member', insertResult[0].id);

      refreshDatabase();
      router.back();
    } catch (error) {
      console.error(error);
      Alert.alert('Failed to Add Member', error instanceof Error ? error.message : 'An unexpected error occurred.');
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg }} keyboardShouldPersistTaps="handled">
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
            <Input label="Phone Number" placeholder="0300 1234567" keyboardType="phone-pad" value={value} onChangeText={onChange} error={errors.phone?.message} />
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

        {/* Discount */}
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

        <DateField
          label="Joining Date"
          value={joinDate}
          onChange={(date) => setValue('joinDate', date, { shouldValidate: true })}
          error={errors.joinDate?.message}
        />

        <Controller control={control} name="notes"
          render={({ field: { onChange, value } }) => (
            <Input label="Notes (Optional)" placeholder="Additional details..." value={value} onChangeText={onChange} multiline style={{ height: 90, paddingTop: 14 }} />
          )}
        />

        <View style={[styles.hintBox, { backgroundColor: `${colors.primary}12`, borderColor: `${colors.primary}30`, borderRadius: radius.md }]}>
          <MaterialIcons name="info-outline" size={15} color={colors.primary} />
          <Text style={[styles.hintText, { color: colors.primary }]}>
            First fee will be due exactly 1 month after the joining date.
          </Text>
        </View>

        <Button title="Save Member" onPress={handleSubmit(onSubmit)} loading={isSubmitting} style={{ marginTop: 12, marginBottom: 12 }} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { padding: 20 },
  photoContainer: { alignItems: 'center', marginBottom: 24, marginTop: 8 },
  photoBtn: { width: 100, height: 100, borderRadius: 50, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photoImg: { width: '100%', height: '100%' },
  photoLabel: { marginTop: 12, fontSize: 13, fontWeight: '500' },
  divider: { height: 1, marginVertical: 16 },
  hintBox: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10, borderWidth: 1, marginBottom: 4 },
  hintText: { fontSize: 12, fontWeight: '500', flex: 1 },
});
