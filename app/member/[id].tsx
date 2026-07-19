import { View, Text, ScrollView, Image, TouchableOpacity, Alert, StyleSheet, Modal } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db, refreshDatabase, subscribeToRefresh } from '../../db/client';
import { members, feeRecords } from '../../db/schema';
import { eq, desc } from 'drizzle-orm';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme } from '../../constants/theme';
import { useEffect, useState } from 'react';

import { useFocusEffect } from '@react-navigation/native';
import { useCallback } from 'react';

export default function MemberDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { isDark, colors, gradients, radius, spacing, shadow } = useAppTheme();
  const memberId = Number(id);

  const [memberData, setMemberData] = useState<any[]>([]);
  const [feesData, setFeesData] = useState<any[]>([]);
  const [isImageModalVisible, setIsImageModalVisible] = useState(false);

  const fetchData = async () => {
    try {
      const m = await db.select().from(members).where(eq(members.id, memberId));
      const f = await db.select().from(feeRecords).where(eq(feeRecords.memberId, memberId)).orderBy(desc(feeRecords.dueDate));
      setMemberData(m);
      setFeesData(f);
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

  const latestFee = feesData?.[0];
  let status = 'Unknown';
  if (latestFee) {
    if (latestFee.status === 'Paid') {
      status = 'Active';
    } else {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const dueDate = new Date(latestFee.dueDate);
      const timeDiff = dueDate.getTime() - today.getTime();
      const daysUntilDue = timeDiff / (1000 * 3600 * 24);
      
      if (daysUntilDue > 5) {
        status = 'Active';
      } else {
        status = dueDate < today ? 'Overdue' : 'Unpaid';
      }
    }
  }

  const statusColor = status === 'Active' ? colors.primary : status === 'Overdue' ? colors.danger : colors.warning;
  const statusBg = status === 'Active' ? `${colors.primary}20` : status === 'Overdue' ? `${colors.danger}20` : `${colors.warning}20`;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Custom Header */}
      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: 55,
        paddingBottom: spacing.md,
        paddingHorizontal: spacing.lg,
        backgroundColor: colors.background,
      }}>
        {/* Back Button */}
        <TouchableOpacity
          onPress={() => router.back()}
          style={{
            width: 38, height: 38,
            borderRadius: 19,
            backgroundColor: colors.surfaceContainerLow,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <MaterialIcons name="arrow-back" size={20} color={colors.text} />
        </TouchableOpacity>

        {/* Title */}
        <Text style={{ fontSize: 17, fontWeight: '700', color: colors.text, flex: 1, textAlign: 'center' }}>
          {member?.name || 'Member Profile'}
        </Text>

        {/* Edit & Delete */}
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <TouchableOpacity
            onPress={() => router.push(`/edit-member?id=${memberId}`)}
            style={{
              width: 38, height: 38,
              borderRadius: 19,
              backgroundColor: `${colors.primary}15`,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MaterialIcons name="edit" size={18} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleDelete}
            style={{
              width: 38, height: 38,
              borderRadius: 19,
              backgroundColor: `${colors.danger}15`,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MaterialIcons name="delete" size={18} color={colors.danger} />
          </TouchableOpacity>
        </View>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: spacing.lg }}>

        <View style={styles.profileHero}>
          <TouchableOpacity 
            style={[styles.avatarWrap, { shadowColor: colors.primary }]}
            onPress={() => member.photo && setIsImageModalVisible(true)}
            disabled={!member.photo}
          >
            {member.photo ? (
              <Image source={{ uri: member.photo }} style={styles.avatar} />
            ) : (
              <LinearGradient colors={gradients.avatar as unknown as [string, string, ...string[]]} style={styles.avatar}>
                <Text style={styles.avatarText}>{member.name.charAt(0).toUpperCase()}</Text>
              </LinearGradient>
            )}
          </TouchableOpacity>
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
            <Text style={[styles.detailVal, { color: colors.text }]}>PKR {member.monthlyFee}</Text>
          </View>
          {latestFee && (() => {
            const isPaid = latestFee.status === 'Paid';
            const due = new Date(latestFee.dueDate).getTime();
            const today = new Date().setHours(0,0,0,0);
            const isActive = isPaid || (due - today > 5 * 86400000);
            return (
              <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
                <Text style={{ color: colors.textSecondary }}>Status</Text>
                <View style={[styles.statusBadge, { backgroundColor: isActive ? `${colors.primary}20` : `${colors.danger}20` }]}>
                  <Text style={{ color: isActive ? colors.primary : colors.danger, fontWeight: '700', fontSize: 12 }}>
                    {isActive ? 'ACTIVE' : 'UNPAID'}
                  </Text>
                </View>
              </View>
            );
          })()}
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
                  <Text style={{ fontWeight: '800', fontSize: 15, color: colors.text, marginBottom: 4 }}>PKR {fee.amount}</Text>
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

      {/* Image Modal */}
      <Modal
        visible={isImageModalVisible}
        transparent={true}
        onRequestClose={() => setIsImageModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity 
            style={styles.modalCloseArea}
            onPress={() => setIsImageModalVisible(false)}
          >
            <View style={styles.modalContent}>
              <TouchableOpacity 
                style={styles.closeButton}
                onPress={() => setIsImageModalVisible(false)}
              >
                <MaterialIcons name="close" size={32} color="#FFFFFF" />
              </TouchableOpacity>
              {member?.photo && (
                <Image 
                  source={{ uri: member.photo }} 
                  style={styles.fullImage}
                  resizeMode="contain"
                />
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
  feeBadgeText: { fontSize: 11, fontWeight: '800' },
  
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseArea: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '90%',
    height: '80%',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  closeButton: {
    position: 'absolute',
    top: -50,
    right: 10,
    zIndex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 25,
    padding: 8,
  },
  fullImage: {
    width: '100%',
    height: '100%',
    borderRadius: 10,
  },
});
