import { View, ScrollView, Text, Alert, ActivityIndicator, TouchableOpacity, StyleSheet, useColorScheme } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { db } from '../../db/client';
import { expenses, expenseCategories } from '../../db/schema';
import { useRouter } from 'expo-router';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Picker } from '@react-native-picker/picker';
import { useState, useEffect } from 'react';
import { eq } from 'drizzle-orm';
import { MaterialIcons } from '@expo/vector-icons';

const expenseSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  amount: z.string().min(1, 'Amount is required'),
  categoryId: z.string().min(1, 'Category is required'),
  date: z.string().min(1, 'Date is required (YYYY-MM-DD)'),
  notes: z.string().optional(),
});

type ExpenseFormData = z.infer<typeof expenseSchema>;

export function ExpenseForm({ expenseId }: { expenseId?: number }) {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  
  const { data: categories } = useLiveQuery(db.select().from(expenseCategories));
  const [loading, setLoading] = useState(!!expenseId);

  const { control, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<ExpenseFormData>({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      title: '',
      amount: '',
      categoryId: '',
      date: new Date().toISOString().split('T')[0],
      notes: '',
    }
  });

  useEffect(() => {
    if (expenseId) {
      const loadExpense = async () => {
        try {
          const res = await db.select().from(expenses).where(eq(expenses.id, expenseId));
          if (res.length > 0) {
            reset({
              title: res[0].title,
              amount: res[0].amount.toString(),
              categoryId: res[0].categoryId.toString(),
              date: res[0].date,
              notes: res[0].notes || '',
            });
          }
        } catch (e) {
          console.error(e);
        } finally {
          setLoading(false);
        }
      };
      loadExpense();
    }
  }, [expenseId, reset]);

  const onSubmit = async (data: ExpenseFormData) => {
    try {
      if (expenseId) {
        await db.update(expenses).set({
          title: data.title,
          amount: Number(data.amount),
          categoryId: Number(data.categoryId),
          date: data.date,
          notes: data.notes || null,
        }).where(eq(expenses.id, expenseId));
      } else {
        await db.insert(expenses).values({
          title: data.title,
          amount: Number(data.amount),
          categoryId: Number(data.categoryId),
          date: data.date,
          notes: data.notes || null,
        });
      }
      router.back();
    } catch (error) {
      Alert.alert('Error', 'Failed to save expense');
    }
  };

  const handleDelete = () => {
    Alert.alert('Delete Expense', 'Are you sure you want to delete this expense?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        if (expenseId) {
          await db.delete(expenses).where(eq(expenses.id, expenseId));
          router.back();
        }
      }}
    ]);
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: isDark ? '#0F0F1A' : '#F3F4F6' }]}>
        <ActivityIndicator size="large" color="#818CF8" />
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: isDark ? '#0F0F1A' : '#F3F4F6' }} contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <View style={[styles.card, { backgroundColor: isDark ? '#1A1A2E' : '#FFFFFF' }]}>
        
        {expenseId && (
          <View style={styles.deleteWrap}>
            <TouchableOpacity onPress={handleDelete} style={styles.deleteBtn}>
              <MaterialIcons name="delete" size={18} color="#EF4444" />
              <Text style={styles.deleteTxt}>Delete Expense</Text>
            </TouchableOpacity>
          </View>
        )}

        <Controller
          control={control}
          name="title"
          render={({ field: { onChange, value } }) => (
            <Input label="Expense Title" placeholder="e.g. Electric Bill" value={value} onChangeText={onChange} error={errors.title?.message} />
          )}
        />

        <Controller
          control={control}
          name="amount"
          render={({ field: { onChange, value } }) => (
            <Input label="Amount (Rs)" placeholder="1500" keyboardType="numeric" value={value} onChangeText={onChange} error={errors.amount?.message} />
          )}
        />

        <View style={{ marginBottom: 16 }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: isDark ? '#9CA3AF' : '#6B7280', marginBottom: 6, marginLeft: 2 }}>Category</Text>
          <View style={[styles.pickerWrap, { backgroundColor: isDark ? '#1A1A2E' : '#FFFFFF', borderColor: errors.categoryId ? '#EF4444' : (isDark ? '#374151' : '#E5E7EB') }]}>
            <Controller
              control={control}
              name="categoryId"
              render={({ field: { onChange, value } }) => (
                <Picker
                  selectedValue={value}
                  onValueChange={onChange}
                  style={{ color: isDark ? '#F9FAFB' : '#111827', height: 52 }}
                  dropdownIconColor={isDark ? '#9CA3AF' : '#6B7280'}
                >
                  <Picker.Item label="Select Category" value="" />
                  {categories?.map((cat) => (
                    <Picker.Item key={cat.id} label={cat.name} value={cat.id.toString()} />
                  ))}
                </Picker>
              )}
            />
          </View>
          {errors.categoryId && <Text style={{ fontSize: 11, color: '#EF4444', marginTop: 4, marginLeft: 2, fontWeight: '500' }}>{errors.categoryId.message}</Text>}
        </View>

        <Controller
          control={control}
          name="date"
          render={({ field: { onChange, value } }) => (
            <Input label="Date" placeholder="YYYY-MM-DD" value={value} onChangeText={onChange} error={errors.date?.message} />
          )}
        />

        <Controller
          control={control}
          name="notes"
          render={({ field: { onChange, value } }) => (
            <Input label="Notes (Optional)" placeholder="Additional details..." value={value} onChangeText={onChange} error={errors.notes?.message} multiline style={{ height: 100, paddingTop: 14 }} />
          )}
        />

        <Button title={expenseId ? "Update Expense" : "Save Expense"} onPress={handleSubmit(onSubmit)} loading={isSubmitting} style={{ marginTop: 12, marginBottom: 12 }} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: { padding: 20, borderRadius: 24, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 3 },
  pickerWrap: { borderRadius: 12, borderWidth: 1.5, overflow: 'hidden', justifyContent: 'center' },
  deleteWrap: { alignItems: 'flex-end', marginBottom: 20 },
  deleteBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(239,68,68,0.1)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, gap: 4 },
  deleteTxt: { color: '#EF4444', fontWeight: '700', fontSize: 13 },
});
