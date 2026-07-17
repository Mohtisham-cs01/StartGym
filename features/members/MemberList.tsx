import { View, Text, FlatList, TouchableOpacity, TextInput, Image } from 'react-native';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db } from '../../db/client';
import { members, feeRecords } from '../../db/schema';
import { Card } from '../../components/Card';
import { MaterialIcons } from '@expo/vector-icons';
import { desc } from 'drizzle-orm';
import { useState, useMemo } from 'react';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme } from '../../constants/theme';

export function MemberList() {
  const router = useRouter();
  const { colors, gradients, radius, spacing, shadow } = useAppTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<'All' | 'Paid' | 'Unpaid' | 'Overdue'>('All');

  const { data: membersData } = useLiveQuery(db.select().from(members).orderBy(desc(members.createdAt)));
  const { data: feesData } = useLiveQuery(db.select().from(feeRecords));

  const filteredMembers = useMemo(() => {
    if (!membersData || !feesData) return [];

    const membersWithStatus = membersData.map((m) => {
      const memberFees = feesData
        .filter((f) => f.memberId === m.id)
        .sort((a, b) => new Date(b.dueDate).getTime() - new Date(a.dueDate).getTime());

      const latestFee = memberFees[0];
      let status = 'Unknown';
      if (latestFee) {
        if (latestFee.status === 'Paid') {
          status = 'Paid';
        } else {
          // Check if overdue (start of today)
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          const dueDate = new Date(latestFee.dueDate);

          if (dueDate < today) {
            status = 'Overdue';
          } else {
            status = 'Unpaid';
          }
        }
      }

      return { ...m, derivedStatus: status };
    });

    return membersWithStatus.filter((m) => {
      const matchesSearch = m.name.toLowerCase().includes(searchQuery.toLowerCase()) || m.phone.includes(searchQuery);
      const matchesFilter = filter === 'All' || m.derivedStatus === filter;
      return matchesSearch && matchesFilter;
    });
  }, [membersData, feesData, searchQuery, filter]);

  const statusColors = (status: string) => {
    if (status === 'Paid') return { bg: colors.successBg, fg: colors.success };
    if (status === 'Overdue') return { bg: colors.dangerBg, fg: colors.danger };
    return { bg: colors.warningBg, fg: colors.warning };
  };

  const FilterChip = ({ label }: { label: 'All' | 'Paid' | 'Unpaid' | 'Overdue' }) => {
    const active = filter === label;
    return (
      <TouchableOpacity
        onPress={() => setFilter(label)}
        className="mr-2"
        style={{
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.sm,
          borderRadius: radius.pill,
          backgroundColor: active ? colors.primary : colors.surfaceAlt,
          borderWidth: active ? 0 : 1,
          borderColor: colors.border,
        }}
      >
        <Text style={{ color: active ? '#FFFFFF' : colors.textSecondary, fontWeight: active ? '700' : '500' }}>
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <View style={{ padding: spacing.lg }}>
        <View
          className="flex-row items-center"
          style={{
            backgroundColor: colors.surface,
            borderRadius: radius.md,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            marginBottom: spacing.lg,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <MaterialIcons name="search" size={22} color={colors.textMuted} />
          <TextInput
            className="flex-1 ml-2"
            style={{ color: colors.text }}
            placeholder="Search members..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
        <View className="flex-row">
          <FilterChip label="All" />
          <FilterChip label="Paid" />
          <FilterChip label="Unpaid" />
          <FilterChip label="Overdue" />
        </View>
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
          contentContainerStyle={{ padding: 16, paddingTop: 0 }}
          renderItem={({ item }) => {
            const sc = statusColors(item.derivedStatus);
            return (
              <TouchableOpacity onPress={() => router.push(`/member/${item.id}`)} activeOpacity={0.8}>
                <Card
                  className="mb-4 flex-row items-center"
                  style={[{ borderRadius: radius.lg, borderColor: colors.border, backgroundColor: colors.surface }, shadow('#000', 0.05, 2)]}
                >
                  <View
                    style={{
                      width: 48, height: 48, borderRadius: radius.pill,
                      alignItems: 'center', justifyContent: 'center', marginRight: spacing.md,
                      overflow: 'hidden', backgroundColor: colors.primaryMuted,
                    }}
                  >
                    {item.photo ? (
                      <Image source={{ uri: item.photo }} className="w-full h-full" />
                    ) : (
                      <LinearGradient colors={gradients.avatar as unknown as [string, string, ...string[]]} style={{ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 17 }}>{item.name.charAt(0).toUpperCase()}</Text>
                      </LinearGradient>
                    )}
                  </View>
                  <View className="flex-1">
                    <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{item.name}</Text>
                    <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 2 }}>{item.phone}</Text>
                  </View>
                  <View className="items-end">
                    <View style={{ paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.sm, marginBottom: spacing.xs, backgroundColor: sc.bg }}>
                      <Text style={{ fontSize: 11, fontWeight: '800', color: sc.fg }}>
                        {item.derivedStatus}
                      </Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={22} color={colors.textMuted} />
                  </View>
                </Card>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}
