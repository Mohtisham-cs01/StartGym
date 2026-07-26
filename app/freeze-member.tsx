import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useState } from 'react';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { DateField } from '../components/DatePicker';
import { AppHeader } from '../components/AppHeader';
import { useAppTheme } from '../constants/theme';
import { dialogService } from '../features/dialogs';
import { createFreeze } from '../features/freezes/FreezeActions';
import { addDays, todayStr } from '../utils/feeCalculations';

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
      dialogService.alert({ title: 'Missing Dates', message: 'Please enter both start and end date (YYYY-MM-DD).' });
      return;
    }
    if (endDate < startDate) {
      dialogService.alert({ title: 'Invalid Range', message: 'End date must be after start date.' });
      return;
    }

    const confirmed = await dialogService.confirm({
      title: 'Freeze Membership',
      message: `Freeze this membership from ${startDate} to ${endDate}? Their due date will shift forward by the same duration.`,
      confirmText: 'Freeze',
    });
    if (!confirmed) return;

    setSubmitting(true);
    try {
      await createFreeze(Number(memberId), startDate, endDate, reason || null);
      router.back();
    } catch (error) {
      dialogService.error({ title: 'Failed to Freeze', message: error instanceof Error ? error.message : 'Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ headerShown: false, presentation: 'modal' }} />
      <AppHeader title="Freeze Membership" showBack backIcon="close" />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: spacing.lg }} keyboardShouldPersistTaps="handled">
      <View style={[styles.card, { backgroundColor: colors.card, borderRadius: radius.xxl, borderWidth: 1, borderColor: colors.border, padding: spacing.xl }, shadow('#000', 0.05, 3)]}>
        <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: spacing.md }}>Freeze Membership</Text>
        <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: spacing.xl }}>
          Due date will pause during the freeze and shift forward by the freeze duration once it ends.
        </Text>

        <DateField label="Start Date" value={startDate} onChange={setStartDate} />

        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 }}>Quick Duration</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm }}>
          {[7, 15, 30].map((days) => (
            <TouchableOpacity
              key={days}
              onPress={() => setEndDate(addDays(startDate, days - 1))}
              style={{
                flex: 1, paddingVertical: 10, alignItems: 'center',
                borderRadius: radius.md, backgroundColor: colors.surfaceAlt,
                borderWidth: 1, borderColor: colors.border,
              }}
            >
              <Text style={{ fontWeight: '700', fontSize: 12, color: colors.textSecondary }}>{days} days</Text>
            </TouchableOpacity>
          ))}
        </View>

        <DateField label="End Date" value={endDate} onChange={setEndDate} />
        <Input label="Reason (Optional)" placeholder="Travel, injury, exams..." value={reason} onChangeText={setReason} multiline style={{ height: 90, paddingTop: 14 }} />

        <Button title="Freeze Membership" onPress={onSubmit} loading={submitting} style={{ marginTop: 12 }} />
      </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {},
});
