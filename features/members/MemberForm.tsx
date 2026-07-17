import { View, ScrollView } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { db } from '../../db/client';
import { members } from '../../db/schema';
import { useRouter } from 'expo-router';

const memberSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  phone: z.string().min(1, 'Phone is required'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  monthlyFee: z.string().min(1, 'Monthly fee is required'),
});

type MemberFormData = z.infer<typeof memberSchema>;

export function MemberForm() {
  const router = useRouter();
  const { control, handleSubmit, formState: { errors, isSubmitting } } = useForm<MemberFormData>({
    resolver: zodResolver(memberSchema),
    defaultValues: {
      name: '',
      phone: '',
      email: '',
      monthlyFee: '',
    }
  });

  const onSubmit = async (data: MemberFormData) => {
    try {
      await db.insert(members).values({
        name: data.name,
        phone: data.phone,
        email: data.email || null,
        monthlyFee: Number(data.monthlyFee),
        joinDate: new Date().toISOString(),
      });
      router.back();
    } catch (error) {
      console.error(error);
      alert('Failed to add member');
    }
  };

  return (
    <ScrollView className="flex-1 p-4 bg-background" keyboardShouldPersistTaps="handled">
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
          <Input label="Monthly Fee" placeholder="5000" keyboardType="numeric" value={value ? value.toString() : ''} onChangeText={onChange} error={errors.monthlyFee?.message} />
        )}
      />

      <Button title="Save Member" onPress={handleSubmit(onSubmit)} loading={isSubmitting} className="mt-6" />
    </ScrollView>
  );
}
