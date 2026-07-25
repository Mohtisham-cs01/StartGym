import { View, Text, FlatList, StyleSheet, TouchableOpacity, Alert, TextInput } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { db, refreshDatabase } from '../db/client';
import { expenseCategories, expenses } from '../db/schema';
import { eq, count } from 'drizzle-orm';
import { MaterialIcons } from '@expo/vector-icons';
import { useAppTheme } from '../constants/theme';
import { Input } from '../components/Input';

export default function ManageCategoriesScreen() {
  const router = useRouter();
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
      Alert.alert('Rename Failed', 'A category with this name already exists.');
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
      Alert.alert('Add Failed', 'A category with this name already exists.');
    }
  };

  const deleteCategory = async (id: number, name: string) => {
    const usageRows = await db.select({ value: count() }).from(expenses).where(eq(expenses.categoryId, id));
    const usage = usageRows[0]?.value ?? 0;
    if (usage > 0) {
      Alert.alert('Category In Use', `"${name}" is used by ${usage} expense${usage > 1 ? 's' : ''} and can't be deleted. Rename it instead, or reassign those expenses first.`);
      return;
    }
    Alert.alert('Delete Category', `Delete "${name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          await db.delete(expenseCategories).where(eq(expenseCategories.id, id));
          await load();
          refreshDatabase();
        },
      },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: 55, paddingBottom: spacing.md, paddingHorizontal: spacing.lg }}>
        <TouchableOpacity onPress={() => router.back()} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surfaceContainerLow, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border }}>
          <MaterialIcons name="arrow-back" size={20} color={colors.text} />
        </TouchableOpacity>
        <Text style={{ fontSize: 17, fontWeight: '700', color: colors.text, marginLeft: spacing.md }}>Expense Categories</Text>
      </View>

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
                <MaterialIcons name="edit" size={18} color={colors.textMuted} />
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
