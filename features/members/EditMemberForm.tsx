import { View, ScrollView, Text, TouchableOpacity, Image, ActivityIndicator, Alert } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { db, refreshDatabase } from '../../db/client';
import { members } from '../../db/schema';
import { useRouter } from 'expo-router';
import { pickMemberPhoto } from '../../utils/imagePicker';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useState, useEffect } from 'react';
import { eq } from 'drizzle-orm';
import { useAppTheme } from '../../constants/theme';

const editMemberSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  phone: z.string().min(1, 'Phone is required'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  monthlyFee: z.string().min(1, 'Monthly fee is required'),
});

type EditMemberFormData = z.infer<typeof editMemberSchema>;

export function EditMemberForm({ memberId }: { memberId: number }) {
  const router = useRouter();
  const { colors, gradients, radius, spacing } = useAppTheme();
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
    const uri = await pickMemberPhoto();
    if (uri) setPhotoUri(uri);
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

      // Force refresh live queries globally
      refreshDatabase();

      router.back();
    } catch (error) {
      console.error(error);
      Alert.alert('Failed to Update Member', error instanceof Error ? error.message : 'An unexpected error occurred. Please try again.');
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
    <ScrollView className="flex-1 p-4" style={{ backgroundColor: colors.background }} keyboardShouldPersistTaps="handled">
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
        <Text style={{ color: colors.textSecondary, marginTop: spacing.sm, fontSize: 13 }}>Change Photo</Text>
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
