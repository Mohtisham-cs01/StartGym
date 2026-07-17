import { Stack, useLocalSearchParams } from 'expo-router';
import { ExpenseForm } from '../features/expenses/ExpenseForm';
import { View, Text } from 'react-native';

export default function EditExpenseScreen() {
  const { id } = useLocalSearchParams();
  const expenseId = Number(id);

  if (!expenseId || isNaN(expenseId)) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <Text className="text-textSecondary">Invalid Expense ID</Text>
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Edit Expense', presentation: 'modal' }} />
      <ExpenseForm expenseId={expenseId} />
    </>
  );
}
