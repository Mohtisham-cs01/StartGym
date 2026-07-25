import { View, Text, FlatList, StyleSheet, TouchableOpacity } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { db } from '../db/client';
import { activityLogs } from '../db/schema';
import { desc } from 'drizzle-orm';
import { MaterialIcons } from '@expo/vector-icons';
import { useAppTheme } from '../constants/theme';

const ACTION_ICONS: Record<string, keyof typeof MaterialIcons.glyphMap> = {
  member_added: 'person-add',
  member_updated: 'edit',
  member_archived: 'archive',
  member_unarchived: 'unarchive',
  member_frozen: 'ac-unit',
  fee_collected: 'payments',
  expense_added: 'receipt-long',
  expense_updated: 'edit',
  expense_deleted: 'delete',
  backup_created: 'cloud-upload',
  restore_performed: 'cloud-download',
};

export default function ActivityLogScreen() {
  const router = useRouter();
  const { colors, radius, spacing, shadow } = useAppTheme();
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const rows = await db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(200);
      setLogs(rows);
      setLoading(false);
    })();
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: 55, paddingBottom: spacing.md, paddingHorizontal: spacing.lg }}>
        <TouchableOpacity onPress={() => router.back()} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surfaceContainerLow, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border }}>
          <MaterialIcons name="arrow-back" size={20} color={colors.text} />
        </TouchableOpacity>
        <Text style={{ fontSize: 17, fontWeight: '700', color: colors.text, marginLeft: spacing.md }}>Activity Log</Text>
      </View>

      {!loading && logs.length === 0 ? (
        <View style={styles.empty}>
          <MaterialIcons name="history" size={40} color={colors.textMuted} />
          <Text style={{ color: colors.textMuted, marginTop: spacing.sm }}>No activity recorded yet.</Text>
        </View>
      ) : (
        <FlatList
          data={logs}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={{ padding: spacing.xl, paddingBottom: 60 }}
          renderItem={({ item }) => (
            <View style={[styles.row, { backgroundColor: colors.surfaceContainerLow, borderRadius: radius.lg }, shadow('#000', 0.04, 1)]}>
              <View style={[styles.iconWrap, { backgroundColor: `${colors.primary}18` }]}>
                <MaterialIcons name={ACTION_ICONS[item.action] ?? 'info'} size={16} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600' }}>{item.description}</Text>
                <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 2 }}>{new Date(item.createdAt).toLocaleString()}</Text>
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, marginBottom: 10 },
  iconWrap: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
