// Disabled for MVP - Reserved for Future Version
// This screen is intentionally hidden from the tab bar (see app/(tabs)/_layout.tsx).
// The full Reports + Expenses UI is preserved below in comments for easy re-enabling.
//
// Original imports:
// import { MaterialIcons } from '@expo/vector-icons';
// import { Link } from 'expo-router';
// import { useState } from 'react';
// import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
// import { AppHeader } from '../../components/AppHeader';
// import { useAppTheme } from '../../constants/theme';
// import { ExpenseList } from '../../features/expenses/ExpenseList';
// import { ReportsView } from '../../features/reports/ReportsView';
//
// Full implementation: see git history or the commented-out JSX below.

import { PaymentHistoryView } from '../../features/reports/PaymentHistoryView';

export default function ReportsScreen() {
  return <PaymentHistoryView />;
}
