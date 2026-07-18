import { View, ScrollView, Text, TouchableOpacity, Image, StyleSheet, Alert } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { db, refreshDatabase } from '../../db/client';
import { members, feeRecords } from '../../db/schema';
import { useRouter } from 'expo-router';
import { pickMemberPhoto } from '../../utils/imagePicker';

import { MaterialIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { useAppTheme } from '../../constants/theme';

const memberSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  phone: z.string().min(1, 'Phone is required'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  monthlyFee: z.string().min(1, 'Monthly fee is required'),
  dueDate: z.string().min(1, 'Due date is required (YYYY-MM-DD)'),
});

type MemberFormData = z.infer<typeof memberSchema>;

export function MemberForm() {
  const router = useRouter();
  const { colors, radius, spacing, shadow } = useAppTheme();
  const [photoUri, setPhotoUri] = useState<string | null>(null);

  const { control, handleSubmit, formState: { errors, isSubmitting } } = useForm<MemberFormData>({
    resolver: zodResolver(memberSchema),
    defaultValues: {
      name: '',
      phone: '',
      email: '',
      monthlyFee: '',
      dueDate: new Date().toISOString().split('T')[0],
    }
  });

  const pickImage = async () => {
    const uri = await pickMemberPhoto();
    if (uri) setPhotoUri(uri);
  };

  const onSubmit = async (data: MemberFormData) => {
    try {
      const joinDate = new Date().toISOString();
      const insertResult = await db.insert(members).values({
        name: data.name,
        phone: data.phone,
        email: data.email || null,
        monthlyFee: Number(data.monthlyFee),
        joinDate: joinDate,
        photo: photoUri,
      }).returning({ id: members.id });

      const newMemberId = insertResult[0].id;
      const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      const dueMonth = monthNames[new Date(data.dueDate).getMonth()];
      const dueYear = new Date(data.dueDate).getFullYear();

      await db.insert(feeRecords).values({
        memberId: newMemberId,
        month: dueMonth,
        year: dueYear,
        amount: Number(data.monthlyFee),
        status: 'Unpaid',
        dueDate: data.dueDate,
      }).returning({ id: feeRecords.id });

      // Force refresh live queries
      refreshDatabase();

      router.back();
    } catch (error) {
      console.error(error);
      Alert.alert('Failed to Add Member', error instanceof Error ? error.message : 'An unexpected error occurred. Please try again.');
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg }} keyboardShouldPersistTaps="handled">
      <View style={[styles.card, { backgroundColor: colors.card, borderRadius: radius.xxl, borderWidth: 1, borderColor: colors.border }, shadow('#000', 0.05, 3)]}>

        {/* Photo Picker */}
        <View style={styles.photoContainer}>
          <TouchableOpacity onPress={pickImage} style={[styles.photoBtn, { backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }]}>
            {photoUri ? (
              <Image source={{ uri: photoUri }} style={styles.photoImg} />
            ) : (
              <MaterialIcons name="add-a-photo" size={32} color={colors.textSecondary} />
            )}
          </TouchableOpacity>
          <Text style={[styles.photoLabel, { color: colors.textSecondary }]}>Add Photo (Optional)</Text>
        </View>

        <Controller
          control={control}
          name="name"
          render={({ field: { onChange, value } }) => (
            <Input label="Full Name" placeholder="Ali Raza" value={value} onChangeText={onChange} error={errors.name?.message} />
          )}
        />

        <Controller
          control={control}
          name="phone"
          render={({ field: { onChange, value } }) => (
            <Input label="Phone Number" placeholder="0300 1234567" keyboardType="phone-pad" value={value} onChangeText={onChange} error={errors.phone?.message} />
          )}
        />

        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, value } }) => (
            <Input label="Email (Optional)" placeholder="ali@example.com" keyboardType="email-address" value={value} onChangeText={onChange} error={errors.email?.message} autoCapitalize="none" />
          )}
        />

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <Controller
          control={control}
          name="monthlyFee"
          render={({ field: { onChange, value } }) => (
            <Input label="Monthly Fee (PKR)" placeholder="5000" keyboardType="numeric" value={value ? value.toString() : ''} onChangeText={onChange} error={errors.monthlyFee?.message} />
          )}
        />

        <Controller
          control={control}
          name="dueDate"
          render={({ field: { onChange, value } }) => (
            <Input label="First Due Date" placeholder="YYYY-MM-DD" value={value} onChangeText={onChange} error={errors.dueDate?.message} />
          )}
        />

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
});
