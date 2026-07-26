import { MaterialIcons } from '@expo/vector-icons';
import { count, eq } from 'drizzle-orm';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { AppHeader } from '../components/AppHeader';
import { Input } from '../components/Input';
import { useAppTheme } from '../constants/theme';
import { db, refreshDatabase } from '../db/client';
import { dialogService } from '../features/dialogs';
import { expenseCategories, expenses } from '../db/schema';

export default function ManageCategoriesScreen() {
  const { colors, radius, spacing, shadow } = useAppTheme();
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState('');
  const [newCategoryName, setNewCategoryName] = useState('');

  const load = async () => {
    const rows = await db.select().from(expenseCategories);
    setCategories(rows);
  };

  useEffect(() => { load(); }, []);

  const startEdit = (id: number, name: string) => {
    setEditingId(id);
    setEditingName(name);
  };

  const saveEdit = async () => {
    if (!editingId || !editingName.trim()) return;
    try {
      await db.update(expenseCategories).set({ name: editingName.trim() }).where(eq(expenseCategories.id, editingId));
      setEditingId(null);
      await load();
      refreshDatabase();
    } catch {
      dialogService.error({ title: 'Rename Failed', message: 'A category with this name already exists.' });
    }
  };

  const addCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) return;
    try {
      await db.insert(expenseCategories).values({ name });
      setNewCategoryName('');
      await load();
      refreshDatabase();
    } catch {
      dialogService.error({ title: 'Add Failed', message: 'A category with this name already exists.' });
    }
  };

  const deleteCategory = async (id: number, name: string) => {
    const usageRows = await db.select({ value: count() }).from(expenses).where(eq(expenses.categoryId, id));
    const usage = usageRows[0]?.value ?? 0;
    if (usage > 0) {
      dialogService.alert({
        title: 'Category In Use',
        message: `"${name}" is used by ${usage} expense${usage > 1 ? 's' : ''} and can't be deleted. Rename it instead, or reassign those expenses first.`,
      });
      return;
    }
    const confirmed = await dialogService.confirmDelete({ title: 'Delete Category', itemName: `"${name}"` });
    if (!confirmed) return;
    await db.delete(expenseCategories).where(eq(expenseCategories.id, id));
    await load();
    refreshDatabase();
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ headerShown: false }} />
      <AppHeader title="Expense Categories" showBack />

      <View style={{ flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.xl, marginBottom: spacing.md }}>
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
        contentContainerStyle={{ padding: spacing.xl, paddingTop: 0, paddingBottom: 60 }}
        renderItem={({ item }) => (
          <View style={[styles.row, { backgroundColor: colors.surfaceContainerLow, borderRadius: radius.lg }, shadow('#000', 0.04, 1)]}>
            {editingId === item.id ? (
              <TextInput
                value={editingName}
                onChangeText={setEditingName}
                autoFocus
                style={{ flex: 1, color: colors.text, fontSize: 14, fontWeight: '600', paddingVertical: 4 }}
                onSubmitEditing={saveEdit}
              />
            ) : (
              <Text style={{ flex: 1, color: colors.text, fontSize: 14, fontWeight: '600' }}>{item.name}</Text>
            )}

            {editingId === item.id ? (
              <TouchableOpacity onPress={saveEdit} style={{ padding: 6 }}>
                <MaterialIcons name="check" size={20} color={colors.success} />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={() => startEdit(item.id, item.name)} style={{ padding: 6 }}>
                <MaterialIcons name="edit" size={18} color={colors.primary} />
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={() => deleteCategory(item.id, item.name)} style={{ padding: 6 }}>
              <MaterialIcons name="delete" size={18} color={colors.danger} />
            </TouchableOpacity>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, marginBottom: 10 },
});
