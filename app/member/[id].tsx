import { View, Text, ScrollView, Image, TouchableOpacity, Alert } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { db } from '../../db/client';
import { members, feeRecords } from '../../db/schema';
import { eq, desc } from 'drizzle-orm';
import { MaterialIcons } from '@expo/vector-icons';
import { Card } from '../../components/Card';

export default function MemberDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const memberId = Number(id);

  const { data: memberData } = useLiveQuery(db.select().from(members).where(eq(members.id, memberId)));
  const { data: feesData } = useLiveQuery(db.select().from(feeRecords).where(eq(feeRecords.memberId, memberId)).orderBy(desc(feeRecords.dueDate)));

  const member = memberData?.[0];

  if (!member) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <Text className="text-textSecondary">Member not found</Text>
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
          console.error(error);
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
          title: member.name,
          headerRight: () => (
            <View className="flex-row">
              <TouchableOpacity onPress={() => router.push(`/edit-member?id=${memberId}`)} className="mr-4">
                <MaterialIcons name="edit" size={24} color="#4F46E5" />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleDelete}>
                <MaterialIcons name="delete" size={24} color="#EF4444" />
              </TouchableOpacity>
            </View>
          )
        }} 
      />
      <ScrollView className="flex-1 bg-background p-4">
        <View className="items-center mb-6">
          <View className="w-24 h-24 rounded-full bg-primary/20 items-center justify-center overflow-hidden mb-4">
            {member.photo ? (
              <Image source={{ uri: member.photo }} className="w-full h-full" />
            ) : (
              <Text className="text-primary font-bold text-3xl">{member.name.charAt(0).toUpperCase()}</Text>
            )}
          </View>
          <Text className="text-2xl font-bold text-text">{member.name}</Text>
          <Text className="text-textSecondary">{member.phone}</Text>
          {member.email ? <Text className="text-textSecondary">{member.email}</Text> : null}
          
          <View className={`px-3 py-1 rounded-full mt-3 ${
            status === 'Paid' ? 'bg-green-100' :
            status === 'Overdue' ? 'bg-red-100' : 'bg-orange-100'
          }`}>
            <Text className={`font-bold ${
              status === 'Paid' ? 'text-green-700' :
              status === 'Overdue' ? 'text-red-700' : 'text-orange-700'
            }`}>
              Current Status: {status}
            </Text>
          </View>
        </View>

        <Card className="mb-6 p-4">
          <Text className="text-lg font-bold text-text mb-4">Details</Text>
          <View className="flex-row justify-between mb-2">
            <Text className="text-textSecondary">Join Date</Text>
            <Text className="font-semibold text-text">{new Date(member.joinDate).toLocaleDateString()}</Text>
          </View>
          <View className="flex-row justify-between mb-2">
            <Text className="text-textSecondary">Monthly Fee</Text>
            <Text className="font-semibold text-text">{member.monthlyFee}</Text>
          </View>
          {latestFee && (
            <View className="flex-row justify-between">
              <Text className="text-textSecondary">Next Due Date</Text>
              <Text className="font-semibold text-text">{new Date(latestFee.dueDate).toLocaleDateString()}</Text>
            </View>
          )}
        </Card>

        <Text className="text-xl font-bold text-text mb-4">Fee History</Text>
        {(!feesData || feesData.length === 0) ? (
          <Text className="text-textSecondary text-center py-4">No fee records found.</Text>
        ) : (
          feesData.map((fee) => (
            <Card key={fee.id} className="mb-3 p-4 flex-row justify-between items-center">
              <View>
                <Text className="font-bold text-text">{fee.month} {fee.year}</Text>
                <Text className="text-textSecondary text-sm">Due: {fee.dueDate}</Text>
              </View>
              <View className="items-end">
                <Text className="font-bold text-text mb-1">{fee.amount}</Text>
                <View className={`px-2 py-1 rounded-md ${fee.status === 'Paid' ? 'bg-green-100' : 'bg-orange-100'}`}>
                  <Text className={`text-xs font-bold ${fee.status === 'Paid' ? 'text-green-700' : 'text-orange-700'}`}>
                    {fee.status}
                  </Text>
                </View>
              </View>
            </Card>
          ))
        )}
        <View className="h-10" />
      </ScrollView>
    </>
  );
}
