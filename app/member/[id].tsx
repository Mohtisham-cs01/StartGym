import { View, Text, ScrollView, Image, TouchableOpacity, Alert, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db, refreshDatabase, subscribeToRefresh } from '../../db/client';
import { members, feeRecords } from '../../db/schema';
import { eq, desc } from 'drizzle-orm';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme } from '../../constants/theme';
import { useEffect } from 'react';

export default function MemberDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { isDark, colors, gradients, radius, spacing, shadow } = useAppTheme();
  const memberId = Number(id);

  const { data: memberData } = useLiveQuery(db.select().from(members).where(eq(members.id, memberId)));
  const { data: feesData } = useLiveQuery(db.select().from(feeRecords).where(eq(feeRecords.memberId, memberId)).orderBy(desc(feeRecords.dueDate)));

  // Subscribe to global refresh events
  useEffect(() => {
    const unsubscribe = subscribeToRefresh(() => {
      // This will force a re-render when global refresh is called
    });
    return unsubscribe;
  }, []);

  const member = memberData?.[0];

  const handleDelete = () => {
    Alert.alert('Delete Member', 'Are you sure you want to delete this member? All their fee records will also be deleted.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await db.delete(members).where(eq(members.id, memberId));
          refreshDatabase(); // Refresh all screens
          router.replace('/(tabs)/members');
        } catch (error) {
          Alert.alert('Error', 'Failed to delete member');
        }
      }}
    ]);
  };

  if (!member) {
    return (
      <>
        <Stack.Screen
          options={{
            title: 'Member Profile',
            headerShadowVisible: false,
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.text,
          }}
        />
        <View style={[styles.center, { backgroundColor: colors.background }]}>
          <Text style={{ color: colors.textSecondary }}>Member not found</Text>
        </View>
      </>
    );
  }

  const latestFee = feesData?.[0];
  let status = 'Unknown';
  if (latestFee) {
    if (latestFee.status === 'Paid') status = 'Paid';
    else {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const dueDate = new Date(latestFee.dueDate);
      status = dueDate < today ? 'Overdue' : 'Unpaid';
    }
  }

  const statusColor = status === 'Paid' ? colors.success : status === 'Overdue' ? colors.danger : colors.warning;
  const statusBg = status === 'Paid' ? colors.successBg : status === 'Overdue' ? colors.dangerBg : colors.warningBg;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen
        options={{
          title: member?.name || 'Member Profile',
          headerShown: true,
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerBackTitleVisible: false,
          headerRight: () => member ? (
            <View style={{ flexDirection: 'row', gap: spacing.lg, marginRight: spacing.sm }}>
              <TouchableOpacity onPress={() => router.push(`/edit-member?id=${memberId}`)}>
                <MaterialIcons name="edit" size={24} color={colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleDelete}>
                <MaterialIcons name="delete" size={24} color={colors.danger} />
              </TouchableOpacity>
            </View>
          ) : undefined,
        }}
      />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: spacing.lg }}>

        <View style={styles.profileHero}>
          <View style={[styles.avatarWrap, { shadowColor: colors.primary }]}>
            {member.photo ? (
              <Image source={{ uri: member.photo }} style={styles.avatar} />
            ) : (
              <LinearGradient colors={gradients.avatar as unknown as [string, string, ...string[]]} style={styles.avatar}>
                <Text style={styles.avatarText}>{member.name.charAt(0).toUpperCase()}</Text>
              </LinearGradient>
            )}
          </View>
          <Text style={[styles.name, { color: colors.text }]}>{member.name}</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 15, marginBottom: 4 }}>{member.phone}</Text>
          {member.email ? <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{member.email}</Text> : null}

          <View style={[styles.statusBadge, { backgroundColor: statusBg, borderRadius: radius.pill }]}>
            <Text style={[styles.statusText, { color: statusColor }]}>
              Current Status: {status}
            </Text>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: colors.card, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border }, shadow('#000', 0.05, 3)]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Details</Text>
          <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
            <Text style={{ color: colors.textSecondary }}>Join Date</Text>
            <Text style={[styles.detailVal, { color: colors.text }]}>{new Date(member.joinDate).toLocaleDateString()}</Text>
          </View>
          <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
            <Text style={{ color: colors.textSecondary }}>Monthly Fee</Text>
            <Text style={[styles.detailVal, { color: colors.text }]}>Rs {member.monthlyFee}</Text>
          </View>
          {latestFee && (
            <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
              <Text style={{ color: colors.textSecondary }}>Next Due Date</Text>
              <Text style={[styles.detailVal, { color: colors.text }]}>{new Date(latestFee.dueDate).toLocaleDateString()}</Text>
            </View>
          )}
        </View>

        <Text style={[styles.sectionTitle, { color: colors.text }]}>Fee History</Text>

        {(!feesData || feesData.length === 0) ? (
          <View style={{ alignItems: 'center', paddingVertical: spacing.xxl }}>
            <MaterialIcons name="receipt-long" size={40} color={colors.textMuted} />
            <Text style={{ textAlign: 'center', color: colors.textMuted, marginTop: spacing.sm }}>No fee records found.</Text>
          </View>
        ) : (
          feesData.map((fee) => {
            const feeColor = fee.status === 'Paid' ? colors.success : colors.warning;
            const feeBg = fee.status === 'Paid' ? colors.successBg : colors.warningBg;
            return (
              <View key={fee.id} style={[styles.feeCard, { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border }, shadow('#000', 0.04, 2)]}>
                <View>
                  <Text style={{ fontWeight: '700', fontSize: 15, color: colors.text, marginBottom: 2 }}>{fee.month} {fee.year}</Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>Due: {fee.dueDate}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ fontWeight: '800', fontSize: 15, color: colors.text, marginBottom: 4 }}>Rs {fee.amount}</Text>
                  <View style={[styles.feeBadge, { backgroundColor: feeBg, borderRadius: radius.sm }]}>
                    <Text style={[styles.feeBadgeText, { color: feeColor }]}>{fee.status}</Text>
                  </View>
                </View>
              </View>
            );
          })
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  profileHero: { alignItems: 'center', marginBottom: 30, marginTop: 10 },
  avatarWrap: { width: 110, height: 110, borderRadius: 55, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 8, marginBottom: 16 },
  avatar: { width: '100%', height: '100%', borderRadius: 55, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarText: { color: '#FFFFFF', fontSize: 40, fontWeight: '900' },
  name: { fontSize: 26, fontWeight: '800', marginBottom: 4 },
  statusBadge: { paddingHorizontal: 16, paddingVertical: 6, marginTop: 16 },
  statusText: { fontWeight: '700', fontSize: 13 },
  card: { padding: 20, marginBottom: 24 },
  cardTitle: { fontSize: 18, fontWeight: '700', marginBottom: 16 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1 },
  detailVal: { fontWeight: '600', fontSize: 15 },
  sectionTitle: { fontSize: 20, fontWeight: '800', marginBottom: 16, marginLeft: 4 },
  feeCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, marginBottom: 12 },
  feeBadge: { paddingHorizontal: 8, paddingVertical: 4 },
  feeBadgeText: { fontSize: 11, fontWeight: '800' }
});
