import { Stack, useLocalSearchParams } from 'expo-router';
import { ExpenseForm } from '../features/expenses/ExpenseForm';
import { View, Text } from 'react-native';
import { AppHeader } from '../components/AppHeader';
import { useAppTheme } from '../constants/theme';

export default function EditExpenseScreen() {
  const { id } = useLocalSearchParams();
  const expenseId = Number(id);
  const { colors } = useAppTheme();

  if (!expenseId || isNaN(expenseId)) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <Stack.Screen options={{ headerShown: false, presentation: 'modal' }} />
        <AppHeader title="Edit Expense" showBack backIcon="close" />
        <View className="flex-1 items-center justify-center">
          <Text style={{ color: colors.textSecondary }}>Invalid Expense ID</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ headerShown: false, presentation: 'modal' }} />
      <AppHeader title="Edit Expense" showBack backIcon="close" />
      <ExpenseForm expenseId={expenseId} />
    </View>
  );
}
