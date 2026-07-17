import { View, Text, ScrollView, Image, TouchableOpacity, Alert, StyleSheet, useColorScheme } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db } from '../../db/client';
import { members, feeRecords } from '../../db/schema';
import { eq, desc } from 'drizzle-orm';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

export default function MemberDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const memberId = Number(id);

  const { data: memberData } = useLiveQuery(db.select().from(members).where(eq(members.id, memberId)));
  const { data: feesData } = useLiveQuery(db.select().from(feeRecords).where(eq(feeRecords.memberId, memberId)).orderBy(desc(feeRecords.dueDate)));

  const member = memberData?.[0];

  if (!member) {
    return (
      <View style={[styles.center, { backgroundColor: isDark ? '#0F0F1A' : '#F3F4F6' }]}>
        <Text style={{ color: isDark ? '#9CA3AF' : '#6B7280' }}>Member not found</Text>
      </View>
    );
  }

  const handleDelete = () => {
    Alert.alert('Delete Member', 'Are you sure you want to delete this member? All their fee records will also be deleted.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await db.delete(members).where(eq(members.id, memberId));
          router.replace('/(tabs)/members');
        } catch (error) {
          Alert.alert('Error', 'Failed to delete member');
        }
      }}
    ]);
  };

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

  return (
    <>
      <Stack.Screen 
        options={{ 
          title: '',
          headerShadowVisible: false,
          headerStyle: { backgroundColor: isDark ? '#0F0F1A' : '#F3F4F6' },
          headerTintColor: isDark ? '#FFFFFF' : '#111827',
          headerRight: () => (
            <View style={{ flexDirection: 'row', gap: 16, marginRight: 8 }}>
              <TouchableOpacity onPress={() => router.push(`/edit-member?id=${memberId}`)}>
                <MaterialIcons name="edit" size={24} color={isDark ? '#818CF8' : '#4F46E5'} />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleDelete}>
                <MaterialIcons name="delete" size={24} color="#EF4444" />
              </TouchableOpacity>
            </View>
          )
        }} 
      />
      <ScrollView style={{ flex: 1, backgroundColor: isDark ? '#0F0F1A' : '#F3F4F6' }} contentContainerStyle={{ padding: 16 }}>
        
        <View style={styles.profileHero}>
          <View style={styles.avatarWrap}>
            {member.photo ? (
              <Image source={{ uri: member.photo }} style={styles.avatar} />
            ) : (
              <LinearGradient colors={['#818CF8', '#4F46E5']} style={styles.avatar}>
                <Text style={styles.avatarText}>{member.name.charAt(0).toUpperCase()}</Text>
              </LinearGradient>
            )}
          </View>
          <Text style={[styles.name, { color: isDark ? '#F9FAFB' : '#111827' }]}>{member.name}</Text>
          <Text style={{ color: isDark ? '#9CA3AF' : '#6B7280', fontSize: 15, marginBottom: 4 }}>{member.phone}</Text>
          {member.email ? <Text style={{ color: isDark ? '#9CA3AF' : '#6B7280', fontSize: 13 }}>{member.email}</Text> : null}
          
          <View style={[styles.statusBadge, { 
            backgroundColor: status === 'Paid' ? 'rgba(16,185,129,0.15)' : status === 'Overdue' ? 'rgba(239,68,68,0.15)' : 'rgba(245,158,11,0.15)'
          }]}>
            <Text style={[styles.statusText, {
              color: status === 'Paid' ? '#10B981' : status === 'Overdue' ? '#EF4444' : '#F59E0B'
            }]}>
              Current Status: {status}
            </Text>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: isDark ? '#1A1A2E' : '#FFFFFF' }]}>
          <Text style={[styles.cardTitle, { color: isDark ? '#F9FAFB' : '#111827' }]}>Details</Text>
          <View style={styles.detailRow}>
            <Text style={{ color: isDark ? '#9CA3AF' : '#6B7280' }}>Join Date</Text>
            <Text style={[styles.detailVal, { color: isDark ? '#F9FAFB' : '#111827' }]}>{new Date(member.joinDate).toLocaleDateString()}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={{ color: isDark ? '#9CA3AF' : '#6B7280' }}>Monthly Fee</Text>
            <Text style={[styles.detailVal, { color: isDark ? '#F9FAFB' : '#111827' }]}>Rs {member.monthlyFee}</Text>
          </View>
          {latestFee && (
            <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
              <Text style={{ color: isDark ? '#9CA3AF' : '#6B7280' }}>Next Due Date</Text>
              <Text style={[styles.detailVal, { color: isDark ? '#F9FAFB' : '#111827' }]}>{new Date(latestFee.dueDate).toLocaleDateString()}</Text>
            </View>
          )}
        </View>

        <Text style={[styles.sectionTitle, { color: isDark ? '#F9FAFB' : '#111827' }]}>Fee History</Text>
        
        {(!feesData || feesData.length === 0) ? (
          <Text style={{ textAlign: 'center', color: isDark ? '#6B7280' : '#9CA3AF', marginTop: 20 }}>No fee records found.</Text>
        ) : (
          feesData.map((fee) => (
            <View key={fee.id} style={[styles.feeCard, { backgroundColor: isDark ? '#1A1A2E' : '#FFFFFF' }]}>
              <View>
                <Text style={{ fontWeight: '700', fontSize: 15, color: isDark ? '#F9FAFB' : '#111827', marginBottom: 2 }}>{fee.month} {fee.year}</Text>
                <Text style={{ fontSize: 12, color: isDark ? '#6B7280' : '#9CA3AF' }}>Due: {fee.dueDate}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ fontWeight: '800', fontSize: 15, color: isDark ? '#F9FAFB' : '#111827', marginBottom: 4 }}>Rs {fee.amount}</Text>
                <View style={[styles.feeBadge, { backgroundColor: fee.status === 'Paid' ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.1)' }]}>
                  <Text style={[styles.feeBadgeText, { color: fee.status === 'Paid' ? '#10B981' : '#F59E0B' }]}>{fee.status}</Text>
                </View>
              </View>
            </View>
          ))
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  profileHero: { alignItems: 'center', marginBottom: 30, marginTop: 10 },
  avatarWrap: { width: 110, height: 110, borderRadius: 55, shadowColor: '#4F46E5', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 8, marginBottom: 16 },
  avatar: { width: '100%', height: '100%', borderRadius: 55, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarText: { color: '#FFFFFF', fontSize: 40, fontWeight: '900' },
  name: { fontSize: 26, fontWeight: '800', marginBottom: 4 },
  statusBadge: { paddingHorizontal: 16, paddingVertical: 6, borderRadius: 20, marginTop: 16 },
  statusText: { fontWeight: '700', fontSize: 13 },
  card: { borderRadius: 20, padding: 20, marginBottom: 24, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 3 },
  cardTitle: { fontSize: 18, fontWeight: '700', marginBottom: 16 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(156,163,175,0.1)' },
  detailVal: { fontWeight: '600', fontSize: 15 },
  sectionTitle: { fontSize: 20, fontWeight: '800', marginBottom: 16, marginLeft: 4 },
  feeCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderRadius: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 2 },
  feeBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  feeBadgeText: { fontSize: 11, fontWeight: '800' }
});
