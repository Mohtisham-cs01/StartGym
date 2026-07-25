import { View } from 'react-native';
import { Stack } from 'expo-router';
import { ExpenseForm } from '../features/expenses/ExpenseForm';
import { AppHeader } from '../components/AppHeader';
import { useAppTheme } from '../constants/theme';

export default function AddExpenseScreen() {
  const { colors } = useAppTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ headerShown: false, presentation: 'modal' }} />
      <AppHeader title="Add Expense" showBack backIcon="close" />
      <ExpenseForm />
    </View>
  );
}
