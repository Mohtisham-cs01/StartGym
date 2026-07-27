import { MaterialIcons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { eq } from 'drizzle-orm';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { z } from 'zod';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { useAppTheme } from '../../constants/theme';
import { logActivity } from '../../db/activityLog';
import { db, refreshDatabase } from '../../db/client';
import { members } from '../../db/schema';
import { dialogService } from '../dialogs';
// Disabled for MVP - Reserved for Future Version: Per-member notification on status change
// import { cancelMemberNotification, rescheduleMemberNotification } from '../notifications/NotificationService';
import { fromMinorUnits, toMinorUnits } from '../../utils/feeCalculations';
import type { DiscountType } from '../../utils/feeCalculations';
import { pickMemberPhoto } from '../../utils/imagePicker';

const editMemberSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  phone: z.string()
    .min(9, 'Phone must be at least 9 digits')
    .max(11, 'Phone cannot exceed 11 digits')
    .regex(/^\d+$/, 'Phone must contain only digits'),
  address: z.string().optional(),
  monthlyFee: z.string().min(1, 'Monthly fee is required'),
  discountValue: z.string().optional(),
  notes: z.string().optional(),
});

type EditMemberFormData = z.infer<typeof editMemberSchema>;

export function EditMemberForm({ memberId }: { memberId: number }) {
  const router = useRouter();
  const { colors, gradients, radius, spacing } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [discountType, setDiscountType] = useState<DiscountType>('none');
  const [feeUnlocked, setFeeUnlocked] = useState(false);
  const [memberMeta, setMemberMeta] = useState<{ dueDate: string; isArchived: boolean; status: string } | null>(null);
  // Disabled for MVP - Reserved for Future Version: status setter used by the commented-out toggle UI
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [status, setStatus] = useState<'active' | 'inactive'>('active');
  const scrollRef = useRef<ScrollView>(null);

  const { control, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<EditMemberFormData>({
    resolver: zodResolver(editMemberSchema),
  });

  useEffect(() => {
    const loadMember = async () => {
      try {
        const result = await db.select().from(members).where(eq(members.id, memberId));
        if (result.length > 0) {
          const member = result[0];
          reset({
            name: member.name,
            phone: member.phone,
            address: member.address || '',
            monthlyFee: fromMinorUnits(member.monthlyFee).toString(),
            discountValue: member.discountValue
              ? (member.discountType === 'percent' ? member.discountValue : fromMinorUnits(member.discountValue)).toString()
              : '',
            notes: member.notes || '',
          });
          setDiscountType(member.discountType as DiscountType);
          setStatus(member.status as 'active' | 'inactive');
          setPhotoUri(member.photoUri);
          setMemberMeta({ dueDate: member.dueDate, isArchived: member.isArchived, status: member.status });
        } else {
          dialogService.error({ title: 'Error', message: 'Member not found.' });
          router.back();
        }
      } catch (e) {
        console.error(e);
      } finally {
        setIsLoading(false);
      }
    };
    loadMember();
  }, [memberId, reset, router]);

  const pickImage = async () => {
    const uri = await pickMemberPhoto();
    if (uri) setPhotoUri(uri);
  };

  const onSubmit = async (data: EditMemberFormData) => {
    try {
      await db.update(members)
        .set({
          name: data.name,
          phone: data.phone,
          address: data.address || null,
          monthlyFee: toMinorUnits(Number(data.monthlyFee)),
          discountType,
          discountValue: discountType === 'flat' ? toMinorUnits(Number(data.discountValue) || 0) : Math.round(Number(data.discountValue) || 0),
          notes: data.notes || null,
          status,
          photoUri,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(members.id, memberId));

      await logActivity('member_updated', `${data.name} updated`, 'member', memberId);

      // Disabled for MVP - Reserved for Future Version: Notification cancel/reschedule on status change
      // if (memberMeta && memberMeta.status !== status) {
      //   if (status === 'inactive') {
      //     cancelMemberNotification(memberId).catch((e) => console.error('Notification cancel failed:', e));
      //   } else {
      //     rescheduleMemberNotification({ id: memberId, name: data.name, dueDate: memberMeta.dueDate, status, isArchived: memberMeta.isArchived })
      //       .catch((e) => console.error('Notification reschedule failed:', e));
      //   }
      // }

      refreshDatabase();
      router.back();
    } catch (error) {
      console.error(error);
      dialogService.error({ title: 'Failed to Update Member', message: error instanceof Error ? error.message : 'An unexpected error occurred. Please try again.' });
    }
  };

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center" style={{ backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
    <ScrollView
      ref={scrollRef}
      className="flex-1 p-4"
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      keyboardShouldPersistTaps="handled"
    >
      <View className="items-center mb-6">
        <TouchableOpacity
          onPress={pickImage}
          className="items-center justify-center overflow-hidden"
          style={{
            width: 96, height: 96, borderRadius: radius.pill,
            backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border,
          }}
        >
          {photoUri ? (
            <Image source={{ uri: photoUri }} className="w-full h-full" />
          ) : (
            <LinearGradient colors={gradients.avatar as unknown as [string, string, ...string[]]} style={{ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
              <MaterialIcons name="add-a-photo" size={28} color="#FFFFFF" />
            </LinearGradient>
          )}
        </TouchableOpacity>
        {/* Camera badge sits on the photo itself so it's an obvious tap
            target, instead of relying on the "Change Photo" label below. */}
        <TouchableOpacity
          onPress={pickImage}
          style={{
            position: 'absolute', top: 68, left: '50%', marginLeft: 20,
            width: 32, height: 32, borderRadius: radius.pill,
            backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center',
            borderWidth: 2, borderColor: colors.background,
          }}
        >
          <MaterialIcons name="edit" size={16} color="#000" />
        </TouchableOpacity>
        <Text style={{ color: colors.textSecondary, marginTop: spacing.sm, fontSize: 13 }}>Change Photo</Text>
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
      <Controller control={control} name="monthlyFee"
        render={({ field: { onChange, value } }) => (
          <Input
            label="Monthly Fee"
            placeholder="5000"
            keyboardType="numeric"
            value={value}
            onChangeText={onChange}
            error={errors.monthlyFee?.message}
            editable={feeUnlocked}
            style={!feeUnlocked ? { opacity: 0.6 } : undefined}
          />
        )}
      />
      {!feeUnlocked && (
        <TouchableOpacity onPress={() => setFeeUnlocked(true)} style={{ marginTop: -10, marginBottom: 16 }}>
          <Text style={{ fontSize: 12, color: colors.primary, fontWeight: '600' }}>
            Fee is set from Settings for all members. Tap to override for this member only.
          </Text>
        </TouchableOpacity>
      )}

      {/* Disabled for MVP - Reserved for Future Version: Member Discount UI */}
      {/*
      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 }}>Discount</Text>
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
                {type === 'none' ? 'No Discount' : type === 'flat' ? 'Flat (Rs)' : 'Percent (%)'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {discountType !== 'none' && (
        <Controller control={control} name="discountValue"
          render={({ field: { onChange, value } }) => (
            <Input label={discountType === 'flat' ? 'Discount Amount (Rs)' : 'Discount (%)'} keyboardType="numeric" value={value} onChangeText={onChange} />
          )}
        />
      )}
      */}

      {/* Disabled for MVP - Reserved for Future Version: Member status toggle (Active / Inactive) */}
      {/*
      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 }}>Status</Text>
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
        {(['active', 'inactive'] as const).map((s) => {
          const active = status === s;
          return (
            <TouchableOpacity
              key={s}
              onPress={() => setStatus(s)}
              style={{
                flex: 1, paddingVertical: 10, alignItems: 'center',
                borderRadius: radius.md,
                backgroundColor: active ? colors.primary : colors.surfaceAlt,
                borderWidth: 1, borderColor: active ? colors.primary : colors.border,
              }}
            >
              <Text style={{ fontWeight: '700', fontSize: 12, color: active ? '#000' : colors.textSecondary }}>
                {s === 'active' ? 'Active' : 'Inactive'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      */}

      <Controller control={control} name="notes"
        render={({ field: { onChange, value } }) => (
          <Input
            label="Notes (Optional)"
            value={value}
            onChangeText={onChange}
            multiline
            style={{ height: 90, paddingTop: 14 }}
            onFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 150)}
          />
        )}
      />

      <Button title="Update Member" onPress={handleSubmit(onSubmit)} loading={isSubmitting} className="mt-6 mb-10" />
    </ScrollView>
    </KeyboardAvoidingView>
  );
}
