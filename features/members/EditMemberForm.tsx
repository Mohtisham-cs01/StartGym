import { View, ScrollView, Text, TouchableOpacity, Image, ActivityIndicator, Alert } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { db } from '../../db/client';
import { members } from '../../db/schema';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { MaterialIcons } from '@expo/vector-icons';
import { useState, useEffect } from 'react';
import { eq } from 'drizzle-orm';

const editMemberSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  phone: z.string().min(1, 'Phone is required'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  monthlyFee: z.string().min(1, 'Monthly fee is required'),
});

type EditMemberFormData = z.infer<typeof editMemberSchema>;

export function EditMemberForm({ memberId }: { memberId: number }) {
  const router = useRouter();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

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
            email: member.email || '',
            monthlyFee: member.monthlyFee.toString(),
          });
          setPhotoUri(member.photo);
        } else {
          Alert.alert('Error', 'Member not found');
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

  const onSubmit = async (data: EditMemberFormData) => {
    try {
      await db.update(members)
        .set({
          name: data.name,
          phone: data.phone,
          email: data.email || null,
          monthlyFee: Number(data.monthlyFee),
          photo: photoUri,
        })
        .where(eq(members.id, memberId));
      
      router.back();
    } catch (error) {
      console.error(error);
      Alert.alert('Failed to update member');
    }
  };

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator size="large" color="#4F46E5" />
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 p-4 bg-background" keyboardShouldPersistTaps="handled">
      <View className="items-center mb-6">
        <TouchableOpacity onPress={pickImage} className="w-24 h-24 rounded-full bg-gray-200 dark:bg-gray-800 items-center justify-center overflow-hidden">
          {photoUri ? (
            <Image source={{ uri: photoUri }} className="w-full h-full" />
          ) : (
            <MaterialIcons name="add-a-photo" size={32} color="#9CA3AF" />
          )}
        </TouchableOpacity>
        <Text className="text-textSecondary mt-2 text-sm">Change Photo</Text>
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

      <Controller
        control={control}
        name="monthlyFee"
        render={({ field: { onChange, value } }) => (
          <Input label="Monthly Fee" placeholder="5000" keyboardType="numeric" value={value} onChangeText={onChange} error={errors.monthlyFee?.message} />
        )}
      />

      <Button title="Update Member" onPress={handleSubmit(onSubmit)} loading={isSubmitting} className="mt-6 mb-10" />
    </ScrollView>
  );
}
