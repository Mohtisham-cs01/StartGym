import { View, ScrollView, Text, ActivityIndicator, TouchableOpacity, StyleSheet, Modal, FlatList } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { DateField } from '../../components/DatePicker';
import { db, refreshDatabase } from '../../db/client';
import { expenses, expenseCategories } from '../../db/schema';
import { logActivity } from '../../db/activityLog';
import { useRouter } from 'expo-router';
import { useState, useEffect } from 'react';
import { eq } from 'drizzle-orm';
import { MaterialIcons } from '@expo/vector-icons';
import { useAppTheme } from '../../constants/theme';
import { dialogService } from '../dialogs';
import { formatCurrency, fromMinorUnits, toMinorUnits } from '../../utils/feeCalculations';
import { useSettings } from '../../hooks/useSettings';

const expenseSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  amount: z
    .string()
    .min(1, 'Amount is required')
    .regex(/^\d+(\.\d{1,2})?$/, 'Enter a valid amount')
    .refine((v) => Number(v) > 0, 'Amount must be greater than 0'),
  categoryId: z.string().min(1, 'Category is required'),
  date: z.string().min(1, 'Date is required (YYYY-MM-DD)'),
  notes: z.string().optional(),
});

type ExpenseFormData = z.infer<typeof expenseSchema>;

export function ExpenseForm({ expenseId }: { expenseId?: number }) {
  const router = useRouter();
  const { colors, radius, spacing, shadow } = useAppTheme();
  const { currency } = useSettings();
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [selectedCategoryName, setSelectedCategoryName] = useState('');
  const [newCategoryName, setNewCategoryName] = useState('');

  const { control, handleSubmit, reset, setValue, watch, formState: { errors, isSubmitting } } = useForm<ExpenseFormData>({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      title: '',
      amount: '',
      categoryId: '',
      date: new Date().toISOString().split('T')[0],
      notes: '',
    }
  });

  const categoryId = watch('categoryId');

  useEffect(() => {
    const load = async () => {
      try {
        const cats = await db.select().from(expenseCategories);
        setCategories(cats);

        if (expenseId) {
          const res = await db.select().from(expenses).where(eq(expenses.id, expenseId));
          if (res.length > 0) {
            const catId = res[0].categoryId;
            const catName = cats.find((c) => c.id === catId)?.name || '';
            setSelectedCategoryName(catName);
            reset({
              title: res[0].title,
              amount: fromMinorUnits(res[0].amount).toString(),
              categoryId: catId.toString(),
              date: res[0].date,
              notes: res[0].notes || '',
            });
          }
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [expenseId, reset]);

  const addCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) return;
    try {
      const inserted = await db.insert(expenseCategories).values({ name }).returning({ id: expenseCategories.id, name: expenseCategories.name });
      setCategories((prev) => [...prev, inserted[0]]);
      setValue('categoryId', inserted[0].id.toString(), { shouldValidate: true });
      setSelectedCategoryName(inserted[0].name);
      setNewCategoryName('');
      setShowCategoryModal(false);
    } catch (e) {
      dialogService.error({ title: 'Category Exists', message: 'A category with this name already exists.' });
    }
  };

  const onSubmit = async (data: ExpenseFormData) => {
    try {
      const amountMinor = toMinorUnits(Number(data.amount));
      if (expenseId) {
        await db.update(expenses).set({
          title: data.title,
          amount: amountMinor,
          categoryId: Number(data.categoryId),
          date: data.date,
          notes: data.notes || null,
        }).where(eq(expenses.id, expenseId));
        await logActivity('expense_updated', `${data.title} updated`, 'expense', expenseId);
      } else {
        const inserted = await db.insert(expenses).values({
          title: data.title,
          amount: amountMinor,
          categoryId: Number(data.categoryId),
          date: data.date,
          notes: data.notes || null,
        }).returning({ id: expenses.id });
        await logActivity('expense_added', `${data.title} (${formatCurrency(amountMinor, currency)}) added`, 'expense', inserted[0].id);
      }
      refreshDatabase();
      router.back();
    } catch (error) {
      console.error(error);
      dialogService.error({ title: 'Failed to Save Expense', message: error instanceof Error ? error.message : 'An unexpected error occurred.' });
    }
  };

  const handleDelete = async () => {
    const confirmed = await dialogService.confirmDelete({ title: 'Delete Expense', message: 'Are you sure you want to delete this expense?' });
    if (!confirmed || !expenseId) return;
    await db.delete(expenses).where(eq(expenses.id, expenseId));
    await logActivity('expense_deleted', `Expense #${expenseId} deleted`, 'expense', expenseId);
    refreshDatabase();
    router.back();
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg }} keyboardShouldPersistTaps="handled">
      <View style={[styles.card, { backgroundColor: colors.card, borderRadius: radius.xxl, padding: spacing.xl }, shadow('#000', 0.06, 3)]}>

        {expenseId && (
          <View style={[styles.deleteWrap, { marginBottom: spacing.xl }]}>
            <TouchableOpacity
              onPress={handleDelete}
              style={[styles.deleteBtn, { backgroundColor: colors.dangerBg, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }]}
            >
              <MaterialIcons name="delete" size={18} color={colors.danger} />
              <Text style={[styles.deleteTxt, { color: colors.danger }]}>Delete Expense</Text>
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
            <Input label={`Amount (${currency})`} placeholder="1500" keyboardType="numeric" value={value} onChangeText={onChange} error={errors.amount?.message} />
          )}
        />

        <View style={{ marginBottom: spacing.lg }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6, marginLeft: 2 }}>Category</Text>
          <TouchableOpacity
            onPress={() => setShowCategoryModal(true)}
            style={[
              styles.categoryBtn,
              {
                backgroundColor: colors.surface,
                borderRadius: radius.md,
                borderColor: errors.categoryId ? colors.danger : (categoryId ? colors.primary : colors.border),
                borderWidth: 1.5,
              },
              shadow('#000', 0.02, 1),
            ]}
          >
            <MaterialIcons
              name="category"
              size={18}
              color={selectedCategoryName ? colors.primary : colors.textMuted}
              style={{ marginRight: 8 }}
            />
            <Text style={{ flex: 1, color: selectedCategoryName ? colors.text : colors.textMuted, fontSize: 15 }}>
              {selectedCategoryName || 'Select a category...'}
            </Text>
            <MaterialIcons name="keyboard-arrow-down" size={22} color={colors.textSecondary} />
          </TouchableOpacity>
          {errors.categoryId && (
            <Text style={{ fontSize: 11, color: colors.danger, marginTop: 4, marginLeft: 2, fontWeight: '500' }}>
              {errors.categoryId.message}
            </Text>
          )}
        </View>

        <Controller
          control={control}
          name="date"
          render={({ field: { onChange, value } }) => (
            <DateField label="Date" value={value} onChange={onChange} error={errors.date?.message} />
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

      <Modal visible={showCategoryModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { backgroundColor: colors.card, borderRadius: radius.xxl }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.xl, paddingTop: spacing.xl, paddingBottom: spacing.lg }}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>Select Category</Text>
              <TouchableOpacity onPress={() => setShowCategoryModal(false)}>
                <MaterialIcons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg, marginBottom: spacing.md }}>
              <View style={{ flex: 1 }}>
                <Input placeholder="New category name..." value={newCategoryName} onChangeText={setNewCategoryName} />
              </View>
              <TouchableOpacity
                onPress={addCategory}
                style={{ width: 52, height: 52, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}
              >
                <MaterialIcons name="add" size={24} color="#000" />
              </TouchableOpacity>
            </View>

            <FlatList
              data={categories}
              keyExtractor={(item) => item.id.toString()}
              contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl }}
              renderItem={({ item }) => {
                const isSelected = categoryId === item.id.toString();
                return (
                  <TouchableOpacity
                    onPress={() => {
                      setValue('categoryId', item.id.toString(), { shouldValidate: true });
                      setSelectedCategoryName(item.name);
                      setShowCategoryModal(false);
                    }}
                    style={[
                      styles.categoryRow,
                      {
                        backgroundColor: isSelected ? `${colors.primary}15` : colors.surfaceAlt,
                        borderRadius: radius.lg,
                        borderWidth: isSelected ? 1.5 : 1,
                        borderColor: isSelected ? colors.primary : colors.border,
                        marginBottom: spacing.sm,
                      },
                    ]}
                  >
                    <MaterialIcons
                      name="label"
                      size={18}
                      color={isSelected ? colors.primary : colors.textMuted}
                      style={{ marginRight: spacing.md }}
                    />
                    <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: isSelected ? colors.primary : colors.text }}>
                      {item.name}
                    </Text>
                    {isSelected && <MaterialIcons name="check-circle" size={20} color={colors.primary} />}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: {},
  categoryBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 14 },
  deleteWrap: { alignItems: 'flex-end' },
  deleteBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  deleteTxt: { fontWeight: '700', fontSize: 13 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modalSheet: { maxHeight: '80%' },
  categoryRow: { flexDirection: 'row', alignItems: 'center', padding: 14 },
});
