import { View, Text, ScrollView, Alert, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useState } from 'react';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { useAppTheme } from '../constants/theme';
import { createFreeze } from '../features/freezes/FreezeActions';
import { todayStr } from '../utils/feeCalculations';

export default function FreezeMemberScreen() {
  const { memberId } = useLocalSearchParams();
  const router = useRouter();
  const { colors, radius, spacing, shadow } = useAppTheme();

  const [startDate, setStartDate] = useState(todayStr());
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async () => {
    if (!startDate || !endDate) {
      Alert.alert('Missing Dates', 'Please enter both start and end date (YYYY-MM-DD).');
      return;
    }
    if (endDate < startDate) {
      Alert.alert('Invalid Range', 'End date must be after start date.');
      return;
    }
    setSubmitting(true);
    try {
      await createFreeze(Number(memberId), startDate, endDate, reason || null);
      router.back();
    } catch (error) {
      Alert.alert('Failed to Freeze', error instanceof Error ? error.message : 'Unexpected error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'Freeze Membership', presentation: 'modal' }} />
      <View style={[styles.card, { backgroundColor: colors.card, borderRadius: radius.xxl, borderWidth: 1, borderColor: colors.border, padding: spacing.xl }, shadow('#000', 0.05, 3)]}>
        <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: spacing.md }}>Freeze Membership</Text>
        <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: spacing.xl }}>
          Due date will pause during the freeze and shift forward by the freeze duration once it ends.
        </Text>

        <Input label="Start Date (YYYY-MM-DD)" placeholder="2026-07-24" value={startDate} onChangeText={setStartDate} />
        <Input label="End Date (YYYY-MM-DD)" placeholder="2026-08-08" value={endDate} onChangeText={setEndDate} />
        <Input label="Reason (Optional)" placeholder="Travel, injury, exams..." value={reason} onChangeText={setReason} multiline style={{ height: 90, paddingTop: 14 }} />

        <Button title="Freeze Membership" onPress={onSubmit} loading={submitting} style={{ marginTop: 12 }} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: {},
});
