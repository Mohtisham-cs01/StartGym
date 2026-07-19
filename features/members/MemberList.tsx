import { View, Text, FlatList, TouchableOpacity, TextInput, Image, ScrollView } from 'react-native';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db, refreshDatabase, subscribeToRefresh } from '../../db/client';
import { members, feeRecords } from '../../db/schema';
import { Card } from '../../components/Card';
import { MaterialIcons } from '@expo/vector-icons';
import { desc } from 'drizzle-orm';
import { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme } from '../../constants/theme';

import { useFocusEffect } from '@react-navigation/native';
import { useCallback } from 'react';

export function MemberList() {
  const router = useRouter();
  const { colors, gradients, radius, spacing, shadow } = useAppTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<'All' | 'Active' | 'Unpaid' | 'Overdue'>('All');

  const [membersData, setMembersData] = useState<any[]>([]);
  const [feesData, setFeesData] = useState<any[]>([]);

  const fetchData = async () => {
    try {
      const m = await db.select().from(members).orderBy(desc(members.createdAt));
      const f = await db.select().from(feeRecords);
      setMembersData(m);
      setFeesData(f);
    } catch (error) {
      console.error(error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [])
  );

  useEffect(() => {
    const unsubscribe = subscribeToRefresh(() => {
      fetchData();
    });
    return unsubscribe;
  }, []);

  const filteredMembers = useMemo(() => {
    if (!membersData || !feesData) return [];

    const membersWithStatus = membersData.map((m) => {
      const memberFees = feesData
        .filter((f) => f.memberId === m.id)
        .sort((a, b) => new Date(b.dueDate).getTime() - new Date(a.dueDate).getTime());

      const latestFee = memberFees[0];
      let status = 'Unknown';
      let monthlyFee = m.monthlyFee || 0;
      if (latestFee) {
        monthlyFee = latestFee.amount;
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
          } else if (dueDate < today) {
            status = 'Overdue';
          } else {
            status = 'Unpaid';
          }
        }
      }

      return { ...m, derivedStatus: status, monthlyFee };
    });

    return membersWithStatus.filter((m) => {
      const matchesSearch = m.name.toLowerCase().includes(searchQuery.toLowerCase()) || m.phone.includes(searchQuery);
      const matchesFilter = filter === 'All' || m.derivedStatus === filter;
      return matchesSearch && matchesFilter;
    });
  }, [membersData, feesData, searchQuery, filter]);

  const statusColors = (status: string) => {
    if (status === 'Active' || status === 'Paid') return { bg: `${colors.primary}20`, fg: colors.primary, label: 'ACTIVE' };
    if (status === 'Overdue') return { bg: `${colors.danger}20`, fg: colors.danger, label: 'OVERDUE' };
    return { bg: `${colors.danger}20`, fg: colors.danger, label: 'UNPAID' };
  };

  const FilterChip = ({ label }: { label: 'All' | 'Active' | 'Unpaid' | 'Overdue' }) => {
    const active = filter === label;
    return (
      <TouchableOpacity
        onPress={() => setFilter(label)}
        style={{
          paddingHorizontal: spacing.sm,
          paddingVertical: 8,
          borderRadius: radius.pill,
          backgroundColor: active ? colors.primary : colors.surfaceContainerLow,
          borderWidth: active ? 0 : 1,
          borderColor: colors.border,
        }}
      >
        <Text style={{ color: active ? '#000000' : colors.textSecondary, fontWeight: '600', fontSize: 11, letterSpacing: 0.3 }}>
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      {/* Search & Filters */}
      <View style={{ paddingHorizontal: spacing.xl, paddingTop: spacing.lg, paddingBottom: spacing.md }}>
        {/* Search Bar */}
        <View
          style={{
            backgroundColor: colors.surfaceContainerLow,
            borderRadius: radius.xl,
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.md,
            marginBottom: spacing.lg,
            borderWidth: 1,
            borderColor: colors.border,
            flexDirection: 'row',
            alignItems: 'center',
            ...shadow('#000', 0.04, 1),
          }}
        >
          <MaterialIcons name="search" size={24} color={colors.border} />
          <TextInput
            style={{ flex: 1, marginLeft: spacing.md, color: colors.text, fontSize: 16 }}
            placeholder="Search members by name or phone..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {/* Filter Chips */}
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          style={{ flexDirection: 'row' }}
          contentContainerStyle={{ gap: spacing.sm }}
        >
          <FilterChip label="All" />
          <FilterChip label="Active" />
          <FilterChip label="Unpaid" />
          <FilterChip label="Overdue" />
        </ScrollView>
      </View>

      {filteredMembers.length === 0 ? (
        <View className="flex-1 items-center justify-center py-10">
          <View style={{
            width: 88, height: 88, borderRadius: radius.pill,
            backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center',
            marginBottom: spacing.md,
          }}>
            <MaterialIcons name="group-off" size={44} color={colors.textMuted} />
          </View>
          <Text style={{ color: colors.textSecondary, fontSize: 16, fontWeight: '600' }}>No members found</Text>
          <Text style={{ color: colors.textMuted, fontSize: 13, marginTop: 4 }}>Try a different search or filter</Text>
        </View>
      ) : (
        <FlatList
          data={filteredMembers}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={{ padding: spacing.xl, paddingTop: 0, paddingBottom: 120 }}
          renderItem={({ item }) => {
            const sc = statusColors(item.derivedStatus);
            return (
              <TouchableOpacity 
                onPress={() => router.push(`/member/${item.id}`)} 
                activeOpacity={0.85}
                style={{ marginBottom: spacing.md }}
              >
                <View
                  style={[
                    {
                      backgroundColor: colors.surfaceContainerLow,
                      borderRadius: radius.xxl,
                      padding: spacing.lg,
                      flexDirection: 'row',
                      alignItems: 'center',
                      borderWidth: 0,
                      borderColor: 'transparent',
                    },
                    shadow('#000', 0.06, 2),
                  ]}
                >
                  {/* Avatar */}
                  <View
                    style={{
                      width: 56, 
                      height: 56, 
                      borderRadius: radius.xl,
                      alignItems: 'center', 
                      justifyContent: 'center', 
                      marginRight: spacing.lg,
                      overflow: 'hidden',
                      backgroundColor: colors.primaryMuted,
                    }}
                  >
                    {item.photo ? (
                      <Image source={{ uri: item.photo }} style={{ width: '100%', height: '100%' }} />
                    ) : (
                      <LinearGradient 
                        colors={gradients.avatar as unknown as [string, string, ...string[]]} 
                        style={{ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Text style={{ color: '#000000', fontWeight: '700', fontSize: 20 }}>
                          {item.name.charAt(0).toUpperCase()}
                        </Text>
                      </LinearGradient>
                    )}
                  </View>

                  {/* Info */}
                  <View className="flex-1">
                    <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 4 }}>
                      {item.name}
                    </Text>
                    <Text style={{ fontSize: 14, color: colors.textMuted }}>
                      {item.phone}
                    </Text>
                  </View>

                  {/* Status & Fee */}
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary, letterSpacing: 1, marginBottom: 4 }}>
                      PKR {item.monthlyFee}/mo
                    </Text>
                    {/* Status Badge */}
                    <View style={{ 
                      paddingHorizontal: spacing.sm, 
                      paddingVertical: 2, 
                      borderRadius: radius.pill, 
                      backgroundColor: sc.bg 
                    }}>
                      <Text style={{ 
                        color: sc.fg, 
                        fontSize: 10, fontWeight: '700', letterSpacing: 1
                      }}>
                        {sc.label}
                      </Text>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}
