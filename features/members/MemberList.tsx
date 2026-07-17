import { View, Text, FlatList, TouchableOpacity, TextInput, Image } from 'react-native';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db } from '../../db/client';
import { members, feeRecords } from '../../db/schema';
import { Card } from '../../components/Card';
import { MaterialIcons } from '@expo/vector-icons';
import { desc } from 'drizzle-orm';
import { useState, useMemo } from 'react';
import { useRouter } from 'expo-router';

export function MemberList() {
  const router = useRouter();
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

  const FilterChip = ({ label }: { label: 'All' | 'Paid' | 'Unpaid' | 'Overdue' }) => (
    <TouchableOpacity
      onPress={() => setFilter(label)}
      className={`px-4 py-2 rounded-full mr-2 ${
        filter === label ? 'bg-primary' : 'bg-gray-200 dark:bg-gray-800'
      }`}
    >
      <Text className={`${filter === label ? 'text-white font-bold' : 'text-textSecondary'}`}>
        {label}
      </Text>
    </TouchableOpacity>
  );

  return (
    <View className="flex-1 bg-background">
      <View className="p-4">
        <View className="flex-row items-center bg-gray-100 dark:bg-gray-800 rounded-lg px-3 py-2 mb-4">
          <MaterialIcons name="search" size={24} color="#9CA3AF" />
          <TextInput
            className="flex-1 ml-2 text-text"
            placeholder="Search members..."
            placeholderTextColor="#9CA3AF"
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
          <MaterialIcons name="group-off" size={64} color="#9CA3AF" />
          <Text className="text-textSecondary mt-4 text-lg">No members found</Text>
        </View>
      ) : (
        <FlatList
          data={filteredMembers}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={{ padding: 16, paddingTop: 0 }}
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => router.push(`/member/${item.id}`)}>
              <Card className="mb-4 flex-row items-center p-4">
                <View className="w-12 h-12 rounded-full bg-primary/20 items-center justify-center mr-4 overflow-hidden">
                  {item.photo ? (
                    <Image source={{ uri: item.photo }} className="w-full h-full" />
                  ) : (
                    <Text className="text-primary font-bold text-lg">{item.name.charAt(0).toUpperCase()}</Text>
                  )}
                </View>
                <View className="flex-1">
                  <Text className="text-lg font-bold text-text">{item.name}</Text>
                  <Text className="text-sm text-textSecondary">{item.phone}</Text>
                </View>
                <View className="items-end">
                  <View className={`px-2 py-1 rounded-md mb-1 ${
                    item.derivedStatus === 'Paid' ? 'bg-green-100' :
                    item.derivedStatus === 'Overdue' ? 'bg-red-100' : 'bg-orange-100'
                  }`}>
                    <Text className={`text-xs font-bold ${
                      item.derivedStatus === 'Paid' ? 'text-green-700' :
                      item.derivedStatus === 'Overdue' ? 'text-red-700' : 'text-orange-700'
                    }`}>
                      {item.derivedStatus}
                    </Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={24} color="#6B7280" />
                </View>
              </Card>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}
