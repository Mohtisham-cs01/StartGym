import { Stack } from 'expo-router';
import { ExpenseForm } from '../features/expenses/ExpenseForm';

export default function AddExpenseScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Add Expense', presentation: 'modal' }} />
      <ExpenseForm />
    </>
  );
}
