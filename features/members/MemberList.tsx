import { MaterialIcons } from '@expo/vector-icons';
import { desc, like } from 'drizzle-orm';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Image, RefreshControl, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useAppTheme } from '../../constants/theme';
import { db, subscribeToRefresh } from '../../db/client';
import { freezes, members, payments } from '../../db/schema';
import { formatMoney, todayStr } from '../../utils/feeCalculations';
import { useSettings } from '../../hooks/useSettings';

import { useFocusEffect } from '@react-navigation/native';
import { useCallback } from 'react';

type FilterType = 'All' | 'Active' | 'Inactive' | 'Overdue' | 'Frozen' | 'Archived';

export function MemberList() {
  const router = useRouter();
  const { colors, gradients, radius, spacing, shadow } = useAppTheme();
  const { currency } = useSettings();
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<FilterType>('All');

  const [membersData, setMembersData] = useState<any[]>([]);
  const [freezesData, setFreezesData] = useState<any[]>([]);
  const [receiptMatchMemberIds, setReceiptMatchMemberIds] = useState<Set<number>>(new Set());
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = async () => {
    try {
      const m = await db.select().from(members).orderBy(desc(members.createdAt));
      const f = await db.select().from(freezes);
      setMembersData(m);
      setFreezesData(f);
    } catch (error) {
      console.error(error);
    } finally {
      setLoaded(true);
    }
  };

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setReceiptMatchMemberIds(new Set());
      return;
    }
    (async () => {
      try {
        const matches = await db.select({ memberId: payments.memberId }).from(payments).where(like(payments.receiptNumber, `%${q}%`));
        setReceiptMatchMemberIds(new Set(matches.map((r) => r.memberId)));
      } catch (error) {
        console.error(error);
      }
    })();
  }, [searchQuery]);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  useEffect(() => {
    const unsubscribe = subscribeToRefresh(() => {
      fetchData();
    });
    return unsubscribe;
  }, []);

  const today = todayStr();

  const filteredMembers = useMemo(() => {
    if (!membersData) return [];

    const membersWithStatus = membersData.map((m) => {
      const isFrozen = freezesData.some((fz) => fz.memberId === m.id && fz.startDate <= today && fz.endDate >= today);
      const isOverdue = !m.isArchived && m.status === 'active' && !isFrozen && m.dueDate < today;
      let derivedStatus: FilterType = 'Active';
      if (m.isArchived) derivedStatus = 'Archived';
      else if (isFrozen) derivedStatus = 'Frozen';
      else if (isOverdue) derivedStatus = 'Overdue';
      else if (m.status === 'inactive') derivedStatus = 'Inactive';

      return { ...m, derivedStatus, isFrozen, isOverdue };
    });

    return membersWithStatus.filter((m) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.phone.includes(searchQuery) ||
        (m.memberCode || '').toLowerCase().includes(q) ||
        receiptMatchMemberIds.has(m.id);
      const matchesFilter =
        filter === 'All' ? m.derivedStatus !== 'Archived' : m.derivedStatus === filter;
      return matchesSearch && matchesFilter;
    });
  }, [membersData, freezesData, searchQuery, filter, today, receiptMatchMemberIds]);

  const statusColors = (status: FilterType) => {
    if (status === 'Active') return { bg: `${colors.primary}20`, fg: colors.primary, label: 'ACTIVE' };
    if (status === 'Overdue') return { bg: `${colors.overdue}20`, fg: colors.overdue, label: 'OVERDUE' };
    if (status === 'Frozen') return { bg: `${colors.warning}20`, fg: colors.warning, label: 'FROZEN' };
    if (status === 'Archived') return { bg: `${colors.textMuted}20`, fg: colors.textMuted, label: 'ARCHIVED' };
    return { bg: `${colors.textMuted}20`, fg: colors.textMuted, label: 'INACTIVE' };
  };

  const FilterChip = ({ label }: { label: FilterType }) => {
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
      <View style={{ paddingHorizontal: spacing.xl, paddingTop: spacing.lg, paddingBottom: spacing.md }}>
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
          <MaterialIcons name="search" size={24} color={colors.primary} />
          <TextInput
            style={{ flex: 1, marginLeft: spacing.md, color: colors.text, fontSize: 16 }}
            placeholder="Search by name, phone, member ID, or receipt no..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Clear search">
              <MaterialIcons name="close" size={18} color={colors.primary} />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexDirection: 'row' }}
          contentContainerStyle={{ gap: spacing.sm }}
        >
          <FilterChip label="All" />
          <FilterChip label="Active" />
          <FilterChip label="Overdue" />
          <FilterChip label="Frozen" />
          <FilterChip label="Inactive" />
          <FilterChip label="Archived" />
        </ScrollView>
      </View>

      {!loaded ? (
        <View className="flex-1 items-center justify-center py-10">
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : filteredMembers.length === 0 ? (
        <View className="flex-1 items-center justify-center py-10">
          <View style={{
            width: 88, height: 88, borderRadius: radius.pill,
            backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center',
            marginBottom: spacing.md,
          }}>
            <MaterialIcons name="group-off" size={44} color={colors.primary} />
          </View>
          <Text style={{ color: colors.textSecondary, fontSize: 16, fontWeight: '600' }}>
            {membersData.length === 0 ? 'No members yet' : 'No members found'}
          </Text>
          <Text style={{ color: colors.textMuted, fontSize: 13, marginTop: 4 }}>
            {membersData.length === 0 ? 'Tap the + button to add your first member' : 'Try a different search or filter'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredMembers}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={{ padding: spacing.xl, paddingTop: 0, paddingBottom: 120 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} tintColor={colors.primary} />
          }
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
                      borderWidth: 1,
                      borderColor: colors.border,
                      borderLeftWidth: 4,
                      borderLeftColor: sc.fg,
                    },
                    shadow('#000', 0.06, 2),
                  ]}
                >
                  <View
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: radius.lg,
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginRight: spacing.md,
                      overflow: 'hidden',
                      backgroundColor: colors.primaryMuted,
                    }}
                  >
                    <MemberThumb photoUri={item.photoUri} name={item.name} gradients={gradients} />
                  </View>

                  <View className="flex-1">
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                      <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <View style={{ paddingHorizontal: 7, paddingVertical: 1, borderRadius: radius.pill, backgroundColor: sc.bg }}>
                        <Text style={{ color: sc.fg, fontSize: 9, fontWeight: '700', letterSpacing: 0.5 }}>{sc.label}</Text>
                      </View>
                    </View>
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>
                      {item.memberCode} · {item.phone}
                    </Text>
                    {item.creditBalance !== 0 ? (
                      <Text style={{ fontSize: 11, fontWeight: '700', color: item.creditBalance > 0 ? colors.success : colors.danger, marginTop: 2 }}>
                        {item.creditBalance > 0 ? `Credit ${formatMoney(item.creditBalance, currency)}` : `Owes ${formatMoney(-item.creditBalance, currency)}`}
                      </Text>
                    ) : null}
                  </View>

                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                      {formatMoney(item.monthlyFee, currency)}
                    </Text>
                    <Text style={{ fontSize: 10, color: colors.textMuted }}>/mo</Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={20} color={colors.primary} style={{ marginLeft: spacing.xs }} />
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}

// Falls back to initials if photoUri is set but the file is missing/corrupt
// (e.g. after a partial restore) instead of rendering a blank box.
function MemberThumb({ photoUri, name, gradients }: { photoUri?: string | null; name: string; gradients: any }) {
  const [failed, setFailed] = useState(false);
  if (photoUri && !failed) {
    return <Image source={{ uri: photoUri }} style={{ width: '100%', height: '100%' }} onError={() => setFailed(true)} />;
  }
  return (
    <LinearGradient
      colors={gradients.avatar as unknown as [string, string, ...string[]]}
      style={{ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}
    >
      <Text style={{ color: '#000000', fontWeight: '700', fontSize: 18 }}>{name.charAt(0).toUpperCase()}</Text>
    </LinearGradient>
  );
}
