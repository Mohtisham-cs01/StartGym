import { View, ScrollView, Text, TouchableOpacity, Image, useColorScheme, StyleSheet } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { db } from '../../db/client';
import { members, feeRecords } from '../../db/schema';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { MaterialIcons } from '@expo/vector-icons';
import { useState } from 'react';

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
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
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
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });

    if (!result.canceled) {
      setPhotoUri(result.assets[0].uri);
    }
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
      const dueMonth = new Date(data.dueDate).toLocaleString('default', { month: 'long' });
      const dueYear = new Date(data.dueDate).getFullYear();

      await db.insert(feeRecords).values({
        memberId: newMemberId,
        month: dueMonth,
        year: dueYear,
        amount: Number(data.monthlyFee),
        status: 'Unpaid',
        dueDate: data.dueDate,
      });

      router.back();
    } catch (error) {
      console.error(error);
      alert('Failed to add member');
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: isDark ? '#0F0F1A' : '#F3F4F6' }} contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <View style={[styles.card, { backgroundColor: isDark ? '#1A1A2E' : '#FFFFFF' }]}>
        
        {/* Photo Picker */}
        <View style={styles.photoContainer}>
          <TouchableOpacity onPress={pickImage} style={[styles.photoBtn, { backgroundColor: isDark ? '#374151' : '#E5E7EB' }]}>
            {photoUri ? (
              <Image source={{ uri: photoUri }} style={styles.photoImg} />
            ) : (
              <MaterialIcons name="add-a-photo" size={32} color={isDark ? '#9CA3AF' : '#6B7280'} />
            )}
          </TouchableOpacity>
          <Text style={[styles.photoLabel, { color: isDark ? '#9CA3AF' : '#6B7280' }]}>Add Photo (Optional)</Text>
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

        <View style={styles.divider} />

        <Controller
          control={control}
          name="monthlyFee"
          render={({ field: { onChange, value } }) => (
            <Input label="Monthly Fee (Rs)" placeholder="5000" keyboardType="numeric" value={value ? value.toString() : ''} onChangeText={onChange} error={errors.monthlyFee?.message} />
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
  card: { padding: 20, borderRadius: 24, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 3 },
  photoContainer: { alignItems: 'center', marginBottom: 24, marginTop: 8 },
  photoBtn: { width: 100, height: 100, borderRadius: 50, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photoImg: { width: '100%', height: '100%' },
  photoLabel: { marginTop: 12, fontSize: 13, fontWeight: '500' },
  divider: { height: 1, backgroundColor: 'rgba(156, 163, 175, 0.2)', marginVertical: 16 },
});
