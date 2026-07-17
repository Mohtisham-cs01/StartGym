import { View, Text, FlatList, TouchableOpacity } from 'react-native';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db } from '../../db/client';
import { members } from '../../db/schema';
import { Card } from '../../components/Card';
import { MaterialIcons } from '@expo/vector-icons';
import { desc } from 'drizzle-orm';

export function MemberList() {
  const { data } = useLiveQuery(db.select().from(members).orderBy(desc(members.createdAt)));

  if (!data || data.length === 0) {
    return (
      <View className="flex-1 items-center justify-center py-10">
        <MaterialIcons name="group-off" size={64} color="#9CA3AF" />
        <Text className="text-textSecondary mt-4 text-lg">No members found</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={data}
      keyExtractor={(item) => item.id.toString()}
      contentContainerStyle={{ paddingBottom: 20 }}
      renderItem={({ item }) => (
        <Card className="mb-4 flex-row items-center p-4">
          <View className="w-12 h-12 rounded-full bg-primary/20 items-center justify-center mr-4">
            <Text className="text-primary font-bold text-lg">{item.name.charAt(0).toUpperCase()}</Text>
          </View>
          <View className="flex-1">
            <Text className="text-lg font-bold text-text">{item.name}</Text>
            <Text className="text-sm text-textSecondary">{item.phone}</Text>
          </View>
          <TouchableOpacity className="p-2 bg-gray-100 dark:bg-gray-800 rounded-full">
            <MaterialIcons name="chevron-right" size={24} color="#6B7280" />
          </TouchableOpacity>
        </Card>
      )}
    />
  );
}
