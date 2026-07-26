import { MaterialIcons } from '@expo/vector-icons';
import { eq } from 'drizzle-orm';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useAppTheme } from '../../constants/theme';
import { logActivity } from '../../db/activityLog';
import { db, refreshDatabase } from '../../db/client';
import { members, settings } from '../../db/schema';
import { useSettings } from '../../hooks/useSettings';
import { fromMinorUnits, toMinorUnits } from '../../utils/feeCalculations';
import { dialogService } from '../dialogs';

// Two independent actions sharing one amount field:
// - "Save as Default" only updates settings.defaultMonthlyFee, which the Add
//   Member form prefills — safe to change any time, never touches an
//   existing member's own fee.
// - "Apply to All Members" is the destructive one: overwrites every active
//   member's monthlyFee to match. Kept as an explicit, separately-confirmed
//   action so setting a default for *future* members can never accidentally
//   change what *current* members are being charged.
export function BulkFeeSettings() {
  const { colors, radius, spacing } = useAppTheme();
  const { settings: gymSettings, currency } = useSettings();
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState<'save' | 'apply' | null>(null);
  const didPrefill = useRef(false);

  useEffect(() => {
    if (didPrefill.current || !gymSettings) return;
    didPrefill.current = true;
    if (gymSettings.defaultMonthlyFee) setAmount(String(fromMinorUnits(gymSettings.defaultMonthlyFee)));
  }, [gymSettings]);

  const validAmount = (): number | null => {
    const value = Number(amount);
    if (!amount || Number.isNaN(value) || value <= 0) {
      dialogService.alert({ title: 'Invalid Amount', message: 'Enter a monthly fee amount greater than 0.' });
      return null;
    }
    return value;
  };

  const saveDefault = async () => {
    const value = validAmount();
    if (value === null || !gymSettings) return;
    setBusy('save');
    try {
      await db.update(settings).set({ defaultMonthlyFee: toMinorUnits(value) }).where(eq(settings.id, gymSettings.id));
      refreshDatabase();
      dialogService.success({ title: 'Default Fee Saved', message: `New members will default to ${currency} ${value}/month. Existing members are unchanged.` });
    } catch (e) {
      dialogService.error({ title: 'Save Failed', message: e instanceof Error ? e.message : 'Something went wrong.' });
    } finally {
      setBusy(null);
    }
  };

  const applyToAll = async () => {
    const value = validAmount();
    if (value === null) return;

    const confirmed = await dialogService.confirm({
      title: 'Update Fee for All Members',
      message: `Set every active member's monthly fee to ${currency} ${value}? This does not change any member's existing discount, due date, or payment history.`,
      confirmText: 'Apply to All',
      destructive: true,
    });
    if (!confirmed) return;

    setBusy('apply');
    try {
      const feeMinor = toMinorUnits(value);
      const result = await db.update(members)
        .set({ monthlyFee: feeMinor, updatedAt: new Date().toISOString() })
        .where(eq(members.isArchived, false))
        .returning({ id: members.id });

      if (gymSettings) {
        await db.update(settings).set({ defaultMonthlyFee: feeMinor }).where(eq(settings.id, gymSettings.id));
      }

      await logActivity('member_updated', `Monthly fee set to ${currency} ${value} for all ${result.length} active members`, 'member');
      refreshDatabase();
      dialogService.success({ title: 'Fee Updated', message: `${result.length} member${result.length === 1 ? '' : 's'} updated to ${currency} ${value}/month.` });
    } catch (e) {
      dialogService.error({ title: 'Update Failed', message: e instanceof Error ? e.message : 'Something went wrong while updating fees.' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <View>
      <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: spacing.sm }}>
        Set the gym&apos;s standard monthly fee (e.g. Rs.800, Rs.1000). New members will use this automatically.
      </Text>
      <View style={{
        flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, marginBottom: spacing.sm,
        borderRadius: radius.lg, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border,
      }}>
        <Text style={{ color: colors.textSecondary, fontWeight: '700', marginRight: 6 }}>{currency}</Text>
        <TextInput
          value={amount}
          onChangeText={setAmount}
          placeholder="1000"
          placeholderTextColor={colors.textMuted}
          keyboardType="numeric"
          style={{ flex: 1, paddingVertical: 12, color: colors.text, fontSize: 15, fontWeight: '600' }}
        />
      </View>

      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <TouchableOpacity
          disabled={busy !== null}
          onPress={saveDefault}
          style={{
            flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12,
            borderRadius: radius.lg, backgroundColor: colors.primary, opacity: busy !== null ? 0.6 : 1,
          }}
        >
          {busy === 'save' ? <ActivityIndicator size="small" color={colors.onPrimary} /> : <MaterialIcons name="save" size={16} color={colors.onPrimary} />}
          <Text style={{ color: colors.onPrimary, fontWeight: '800', fontSize: 12 }} numberOfLines={1}>Save as Default</Text>
        </TouchableOpacity>
        <TouchableOpacity
          disabled={busy !== null}
          onPress={applyToAll}
          style={{
            flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, paddingHorizontal: 8,
            borderRadius: radius.lg, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, opacity: busy !== null ? 0.6 : 1,
          }}
        >
          {busy === 'apply' ? <ActivityIndicator size="small" color={colors.primary} /> : <MaterialIcons name="done-all" size={16} color={colors.primary} />}
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12, flexShrink: 1 }} numberOfLines={1}>Apply to All</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
