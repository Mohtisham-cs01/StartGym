import { View, Text, ScrollView, Image, TouchableOpacity, Alert, StyleSheet, Modal } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { db, refreshDatabase, subscribeToRefresh } from '../../db/client';
import { members, payments, freezes } from '../../db/schema';
import { logActivity } from '../../db/activityLog';
import { eq, desc } from 'drizzle-orm';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme } from '../../constants/theme';
import { useEffect, useState } from 'react';
import { calculatePayableFee, todayStr } from '../../utils/feeCalculations';

import { useFocusEffect } from '@react-navigation/native';
import { useCallback } from 'react';

export default function MemberDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { colors, gradients, radius, spacing, shadow } = useAppTheme();
  const memberId = Number(id);

  const [memberData, setMemberData] = useState<any[]>([]);
  const [paymentsData, setPaymentsData] = useState<any[]>([]);
  const [freezesData, setFreezesData] = useState<any[]>([]);
  const [isImageModalVisible, setIsImageModalVisible] = useState(false);

  const fetchData = async () => {
    try {
      const m = await db.select().from(members).where(eq(members.id, memberId));
      const p = await db.select().from(payments).where(eq(payments.memberId, memberId)).orderBy(desc(payments.paymentDate));
      const f = await db.select().from(freezes).where(eq(freezes.memberId, memberId)).orderBy(desc(freezes.startDate));
      setMemberData(m);
      setPaymentsData(p);
      setFreezesData(f);
    } catch (error) {
      console.error(error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [memberId])
  );

  useEffect(() => {
    const unsubscribe = subscribeToRefresh(() => {
      fetchData();
    });
    return unsubscribe;
  }, [memberId]);

  const member = memberData?.[0];

  const handleArchiveToggle = () => {
    if (!member) return;
    const willArchive = !member.isArchived;
    Alert.alert(
      willArchive ? 'Archive Member' : 'Unarchive Member',
      willArchive
        ? 'This hides the member from active lists. Their payment history is kept and nothing is deleted.'
        : 'This restores the member to active lists.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: willArchive ? 'Archive' : 'Unarchive',
          style: willArchive ? 'destructive' : 'default',
          onPress: async () => {
            try {
              await db.update(members).set({ isArchived: willArchive, updatedAt: new Date().toISOString() }).where(eq(members.id, memberId));
              await logActivity(willArchive ? 'member_archived' : 'member_unarchived', `${member.name} ${willArchive ? 'archived' : 'unarchived'}`, 'member', memberId);
              refreshDatabase();
            } catch {
              Alert.alert('Error', 'Failed to update member');
            }
          },
        },
      ]
    );
  };

  if (!member) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: 55, paddingBottom: spacing.md, paddingHorizontal: spacing.lg, backgroundColor: colors.background }}>
          <TouchableOpacity onPress={() => router.back()} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surfaceContainerLow, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border }}>
            <MaterialIcons name="arrow-back" size={20} color={colors.text} />
          </TouchableOpacity>
          <Text style={{ fontSize: 17, fontWeight: '700', color: colors.text, marginLeft: spacing.md }}>Member Profile</Text>
        </View>
        <View style={[styles.center, { backgroundColor: colors.background }]}>
          <Text style={{ color: colors.textSecondary }}>Member not found</Text>
        </View>
      </>
    );
  }

  const today = todayStr();
  const activeFreeze = freezesData.find((f) => f.startDate <= today && f.endDate >= today);
  const isOverdue = !member.isArchived && member.status === 'active' && !activeFreeze && member.dueDate < today;
  const payableFee = calculatePayableFee(member.monthlyFee, member.discountType, member.discountValue);

  let status: 'Active' | 'Overdue' | 'Frozen' | 'Inactive' | 'Archived' = 'Active';
  if (member.isArchived) status = 'Archived';
  else if (activeFreeze) status = 'Frozen';
  else if (isOverdue) status = 'Overdue';
  else if (member.status === 'inactive') status = 'Inactive';

  const statusColor = status === 'Active' ? colors.primary : status === 'Overdue' ? colors.danger : status === 'Frozen' ? colors.warning : colors.textMuted;
  const statusBg = `${statusColor}20`;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: 55,
        paddingBottom: spacing.md,
        paddingHorizontal: spacing.lg,
        backgroundColor: colors.background,
      }}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surfaceContainerLow, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border }}
        >
          <MaterialIcons name="arrow-back" size={20} color={colors.text} />
        </TouchableOpacity>

        <Text style={{ fontSize: 17, fontWeight: '700', color: colors.text, flex: 1, textAlign: 'center' }}>
          {member?.name || 'Member Profile'}
        </Text>

        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <TouchableOpacity
            onPress={() => router.push(`/edit-member?id=${memberId}`)}
            style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: `${colors.primary}15`, alignItems: 'center', justifyContent: 'center' }}
          >
            <MaterialIcons name="edit" size={18} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleArchiveToggle}
            style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: `${colors.danger}15`, alignItems: 'center', justifyContent: 'center' }}
          >
            <MaterialIcons name={member.isArchived ? 'unarchive' : 'archive'} size={18} color={colors.danger} />
          </TouchableOpacity>
        </View>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: spacing.lg }}>

        <View style={styles.profileHero}>
          <TouchableOpacity
            style={[styles.avatarWrap, { shadowColor: colors.primary }]}
            onPress={() => member.photoUri && setIsImageModalVisible(true)}
            disabled={!member.photoUri}
          >
            {member.photoUri ? (
              <Image source={{ uri: member.photoUri }} style={styles.avatar} />
            ) : (
              <LinearGradient colors={gradients.avatar as unknown as [string, string, ...string[]]} style={styles.avatar}>
                <Text style={styles.avatarText}>{member.name.charAt(0).toUpperCase()}</Text>
              </LinearGradient>
            )}
          </TouchableOpacity>
          <Text style={[styles.name, { color: colors.text }]}>{member.name}</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 15, marginBottom: 2 }}>{member.memberCode}</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 14, marginBottom: 4 }}>{member.phone}</Text>
          {member.address ? <Text style={{ color: colors.textMuted, fontSize: 12 }}>{member.address}</Text> : null}

          <View style={[styles.statusBadge, { backgroundColor: statusBg, borderRadius: radius.pill }]}>
            <Text style={[styles.statusText, { color: statusColor }]}>
              {status}{activeFreeze ? ` until ${activeFreeze.endDate}` : ''}
            </Text>
          </View>
        </View>

        {/* Quick actions */}
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.xl }}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push(`/collect-fee?memberId=${memberId}` as any)}
            style={[styles.actionBtn, { backgroundColor: colors.primary, borderRadius: radius.lg }, shadow(colors.primary, 0.25, 4)]}
          >
            <MaterialIcons name="payments" size={18} color="#000" />
            <Text style={[styles.actionBtnText, { color: '#000' }]}>Collect Fee</Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push(`/freeze-member?memberId=${memberId}` as any)}
            style={[styles.actionBtn, { backgroundColor: colors.surfaceContainerLow, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border }]}
          >
            <MaterialIcons name="ac-unit" size={18} color={colors.text} />
            <Text style={[styles.actionBtnText, { color: colors.text }]}>Freeze</Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.card, { backgroundColor: colors.card, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border }, shadow('#000', 0.05, 3)]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Details</Text>
          <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
            <Text style={{ color: colors.textSecondary }}>Join Date</Text>
            <Text style={[styles.detailVal, { color: colors.text }]}>{member.joinDate}</Text>
          </View>
          <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
            <Text style={{ color: colors.textSecondary }}>Monthly Fee</Text>
            <Text style={[styles.detailVal, { color: colors.text }]}>PKR {member.monthlyFee}</Text>
          </View>
          {member.discountType !== 'none' && (
            <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
              <Text style={{ color: colors.textSecondary }}>Payable Fee (after discount)</Text>
              <Text style={[styles.detailVal, { color: colors.primary }]}>PKR {Math.round(payableFee)}</Text>
            </View>
          )}
          <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
            <Text style={{ color: colors.textSecondary }}>Due Date</Text>
            <Text style={[styles.detailVal, { color: isOverdue ? colors.danger : colors.text }]}>{member.dueDate}</Text>
          </View>
          {member.creditBalance > 0 && (
            <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
              <Text style={{ color: colors.textSecondary }}>Credit Balance</Text>
              <Text style={[styles.detailVal, { color: colors.primary }]}>PKR {member.creditBalance}</Text>
            </View>
          )}
          {member.notes ? (
            <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
              <Text style={{ color: colors.textSecondary }}>Notes</Text>
              <Text style={[styles.detailVal, { color: colors.text, flex: 1, textAlign: 'right' }]}>{member.notes}</Text>
            </View>
          ) : null}
        </View>

        {freezesData.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Freeze History</Text>
            {freezesData.map((fz) => (
              <View key={fz.id} style={[styles.feeCard, { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border }, shadow('#000', 0.04, 2)]}>
                <View>
                  <Text style={{ fontWeight: '700', fontSize: 14, color: colors.text, marginBottom: 2 }}>{fz.startDate} → {fz.endDate}</Text>
                  {fz.reason ? <Text style={{ fontSize: 12, color: colors.textMuted }}>{fz.reason}</Text> : null}
                </View>
                {fz.startDate <= today && fz.endDate >= today && (
                  <View style={[styles.feeBadge, { backgroundColor: `${colors.warning}20`, borderRadius: radius.sm }]}>
                    <Text style={[styles.feeBadgeText, { color: colors.warning }]}>ACTIVE</Text>
                  </View>
                )}
              </View>
            ))}
          </>
        )}

        <Text style={[styles.sectionTitle, { color: colors.text }]}>Payment History</Text>

        {(!paymentsData || paymentsData.length === 0) ? (
          <View style={{ alignItems: 'center', paddingVertical: spacing.xxl }}>
            <MaterialIcons name="receipt-long" size={40} color={colors.textMuted} />
            <Text style={{ textAlign: 'center', color: colors.textMuted, marginTop: spacing.sm }}>No payments recorded yet.</Text>
          </View>
        ) : (
          paymentsData.map((p) => (
            <TouchableOpacity
              key={p.id}
              onPress={() => router.push(`/receipt/${p.id}` as any)}
              style={[styles.feeCard, { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border }, shadow('#000', 0.04, 2)]}
            >
              <View>
                <Text style={{ fontWeight: '700', fontSize: 15, color: colors.text, marginBottom: 2 }}>{p.receiptNumber}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>{p.paymentDate} · {p.paymentMethod}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ fontWeight: '800', fontSize: 15, color: colors.text, marginBottom: 4 }}>PKR {p.amount}</Text>
                <View style={[styles.feeBadge, { backgroundColor: `${colors.primary}20`, borderRadius: radius.sm }]}>
                  <Text style={[styles.feeBadgeText, { color: colors.primary }]}>{p.paymentType.toUpperCase()}</Text>
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}
        <View style={{ height: 40 }} />
      </ScrollView>

      <Modal visible={isImageModalVisible} transparent onRequestClose={() => setIsImageModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={styles.modalCloseArea} onPress={() => setIsImageModalVisible(false)}>
            <View style={styles.modalContent}>
              <TouchableOpacity style={styles.closeButton} onPress={() => setIsImageModalVisible(false)}>
                <MaterialIcons name="close" size={32} color="#FFFFFF" />
              </TouchableOpacity>
              {member?.photoUri && (
                <Image source={{ uri: member.photoUri }} style={styles.fullImage} resizeMode="contain" />
              )}
            </View>
          </TouchableOpacity>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  profileHero: { alignItems: 'center', marginBottom: 20, marginTop: 10 },
  avatarWrap: { width: 110, height: 110, borderRadius: 55, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 8, marginBottom: 16 },
  avatar: { width: '100%', height: '100%', borderRadius: 55, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarText: { color: '#FFFFFF', fontSize: 40, fontWeight: '900' },
  name: { fontSize: 26, fontWeight: '800', marginBottom: 4 },
  statusBadge: { paddingHorizontal: 16, paddingVertical: 6, marginTop: 16 },
  statusText: { fontWeight: '700', fontSize: 13 },
  actionBtn: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 14 },
  actionBtnText: { fontWeight: '800', fontSize: 14 },
  card: { padding: 20, marginBottom: 24 },
  cardTitle: { fontSize: 18, fontWeight: '700', marginBottom: 16 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1 },
  detailVal: { fontWeight: '600', fontSize: 15 },
  sectionTitle: { fontSize: 20, fontWeight: '800', marginBottom: 16, marginLeft: 4, marginTop: 4 },
  feeCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, marginBottom: 12 },
  feeBadge: { paddingHorizontal: 8, paddingVertical: 4 },
  feeBadgeText: { fontSize: 11, fontWeight: '800' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.9)', justifyContent: 'center', alignItems: 'center' },
  modalCloseArea: { flex: 1, width: '100%', justifyContent: 'center', alignItems: 'center' },
  modalContent: { width: '90%', height: '80%', justifyContent: 'center', alignItems: 'center', position: 'relative' },
  closeButton: { position: 'absolute', top: -50, right: 10, zIndex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', borderRadius: 25, padding: 8 },
  fullImage: { width: '100%', height: '100%', borderRadius: 10 },
});
