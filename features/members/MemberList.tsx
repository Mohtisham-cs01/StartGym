import { MaterialIcons } from '@expo/vector-icons';
import { desc, like } from 'drizzle-orm';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Image, ListRenderItemInfo, RefreshControl, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useAppTheme } from '../../constants/theme';
import { db } from '../../db/client';
import { freezes, members, payments } from '../../db/schema';
import { useLiveQuery } from '../../hooks/useLiveQuery';
import { useSettings } from '../../hooks/useSettings';
import { calculatePayableFee, formatCurrency, todayStr } from '../../utils/feeCalculations';

type FilterType = 'All' | 'Active' | 'Inactive' | 'Overdue' | 'Frozen' | 'Archived';

// Stable empty-array identity so the useMemo below doesn't see a "changed"
// dependency (and recompute) on every render before data has loaded.
const EMPTY_ARRAY: never[] = [];

async function fetchMemberListData() {
  const [m, f] = await Promise.all([
    db.select().from(members).orderBy(desc(members.createdAt)),
    db.select().from(freezes),
  ]);
  return { members: m, freezes: f };
}

function statusColors(status: FilterType, colors: any) {
  if (status === 'Active') return { bg: `${colors.primary}20`, fg: colors.primary, label: 'ACTIVE' };
  if (status === 'Overdue') return { bg: `${colors.overdue}20`, fg: colors.overdue, label: 'OVERDUE' };
  if (status === 'Frozen') return { bg: `${colors.warning}20`, fg: colors.warning, label: 'FROZEN' };
  if (status === 'Archived') return { bg: `${colors.textMuted}20`, fg: colors.textMuted, label: 'ARCHIVED' };
  return { bg: `${colors.textMuted}20`, fg: colors.textMuted, label: 'INACTIVE' };
}

export function MemberList() {
  const router = useRouter();
  const { colors, gradients, radius, spacing, shadow } = useAppTheme();
  const { currency } = useSettings();
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<FilterType>('All');
  const [receiptMatchMemberIds, setReceiptMatchMemberIds] = useState<Set<number>>(new Set());
  const [refreshing, setRefreshing] = useState(false);

  const { data, loading, refetch } = useLiveQuery(fetchMemberListData);
  const membersData = data?.members ?? EMPTY_ARRAY;
  const freezesData = data?.freezes ?? EMPTY_ARRAY;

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

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const today = todayStr();

  const filteredMembers = useMemo(() => {
    const membersWithStatus = membersData.map((m) => {
      const isFrozen = freezesData.some((fz) => fz.memberId === m.id && fz.startDate <= today && fz.endDate >= today);
      const isOverdue = !m.isArchived && m.status === 'active' && !isFrozen && m.dueDate < today;
      let derivedStatus: FilterType = 'Active';
      if (m.isArchived) derivedStatus = 'Archived';
      else if (isFrozen) derivedStatus = 'Frozen';
      else if (isOverdue) derivedStatus = 'Overdue';
      // Disabled for MVP - Reserved for Future Version: Inactive member status
      // else if (m.status === 'inactive') derivedStatus = 'Inactive';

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

  const renderItem = useCallback(({ item }: ListRenderItemInfo<(typeof filteredMembers)[number]>) => (
    <MemberRow
      item={item}
      currency={currency}
      colors={colors}
      gradients={gradients}
      radius={radius}
      spacing={spacing}
      shadow={shadow}
      router={router}
    />
  ), [currency, colors, gradients, radius, spacing, shadow, router]);

  const keyExtractor = useCallback((item: { id: number }) => item.id.toString(), []);

  const FilterChip = ({ label }: { label: FilterType }) => {
    const active = filter === label;
    return (
      <TouchableOpacity
        onPress={() => setFilter(label)}
        style={{
          paddingHorizontal: spacing.md,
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
      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm }}>
        <View
          style={{
            backgroundColor: colors.surfaceContainerLow,
            borderRadius: radius.xl,
            paddingHorizontal: spacing.lg,
            height: 50,
            borderWidth: 1,
            borderColor: colors.border,
            flexDirection: 'row',
            alignItems: 'center',
            ...shadow('#000', 0.04, 1),
          }}
        >
          <MaterialIcons name="search" size={20} color={colors.primary} />
          <TextInput
            style={{ flex: 1, marginLeft: spacing.sm, color: colors.text, fontSize: 15 }}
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
          style={{ marginTop: spacing.md }}
          contentContainerStyle={{ gap: spacing.xs, paddingRight: spacing.lg }}
        >
          <FilterChip label="All" />
          <FilterChip label="Active" />
          <FilterChip label="Overdue" />
          {/* Disabled for MVP - Reserved for Future Version: Inactive filter chip */}
          {/* <FilterChip label="Inactive" /> */}
          {/*
          <FilterChip label="Frozen" />
          <FilterChip label="Archived" />
          */}
        </ScrollView>
      </View>

      <View style={{ height: 1, backgroundColor: colors.border, marginBottom: spacing.sm }} />

      {loading ? (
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
          keyExtractor={keyExtractor}
          contentContainerStyle={{ padding: spacing.xl, paddingTop: 0, paddingBottom: 120 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} tintColor={colors.primary} />
          }
          renderItem={renderItem}
          removeClippedSubviews
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={7}
        />
      )}
    </View>
  );
}

interface MemberRowItem {
  id: number; name: string; memberCode: string; phone: string; photoUri: string | null;
  monthlyFee: number; discountType: string; discountValue: number; creditBalance: number;
  derivedStatus: FilterType; isOverdue: boolean;
}

const MemberRow = memo(function MemberRow({ item, currency, colors, gradients, radius, spacing, shadow, router }: {
  item: MemberRowItem; currency: string; colors: any; gradients: any; radius: any; spacing: any; shadow: any; router: ReturnType<typeof useRouter>;
}) {
  const sc = statusColors(item.derivedStatus, colors);
  // Built here (not passed down as an inline closure from renderItem) so the
  // handler's identity only changes when this row's own id changes, instead
  // of on every parent re-render — otherwise it defeats this component's memo.
  const onPress = useCallback(() => router.push(`/member/${item.id}`), [router, item.id]);
  // creditBalance is always >= 0 (banked toward the next fee); "owed" is
  // only meaningful once the member is actually overdue.
  const payableFee = calculatePayableFee(item.monthlyFee, item.discountType as any, item.discountValue);
  const owed = item.isOverdue ? Math.max(0, payableFee - item.creditBalance) : 0;
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} style={{ marginBottom: spacing.sm }}>
      <View
        style={[
          {
            backgroundColor: colors.surfaceContainerLow,
            borderRadius: radius.xl,
            padding: spacing.md,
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
            width: 40,
            height: 40,
            borderRadius: radius.md,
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
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3, paddingRight: 4 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text, flexShrink: 1 }} numberOfLines={1}>
              {item.name}
            </Text>
            <View style={{ paddingHorizontal: 7, paddingVertical: 1, borderRadius: radius.pill, backgroundColor: sc.bg }}>
              <Text style={{ color: sc.fg, fontSize: 9, fontWeight: '700', letterSpacing: 0.5 }}>{sc.label}</Text>
            </View>
          </View>
          <Text style={{ fontSize: 12, color: colors.textMuted }}>
            {item.memberCode} · {item.phone}
          </Text>
          {/* Disabled for MVP - Reserved for Future Version: Owed/Credit 
          {owed > 0 ? (
            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.danger, marginTop: 2 }}>
              Owes {formatCurrency(owed, currency)}
            </Text>
          ) : item.creditBalance > 0 ? (
            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.success, marginTop: 2 }}>
              Credit {formatCurrency(item.creditBalance, currency)}
            </Text>
          ) : null}
          */}
        </View>

        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
            {formatCurrency(item.monthlyFee, currency)}
          </Text>
          <Text style={{ fontSize: 10, color: colors.textMuted }}>/mo</Text>
        </View>
        <MaterialIcons name="chevron-right" size={20} color={colors.primary} style={{ marginLeft: spacing.xs }} />
      </View>
    </TouchableOpacity>
  );
});

// Falls back to initials if photoUri is set but the file is missing/corrupt
// (e.g. after a partial restore) instead of rendering a blank box.
const MemberThumb = memo(function MemberThumb({ photoUri, name, gradients }: { photoUri?: string | null; name: string; gradients: any }) {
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
});
