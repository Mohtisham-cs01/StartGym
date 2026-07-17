import { View, Text, TouchableOpacity } from 'react-native';
import { MemberList } from '../../features/members/MemberList';
import { MaterialIcons } from '@expo/vector-icons';
import { Link } from 'expo-router';

export default function MembersScreen() {
  return (
    <View className="flex-1 bg-background p-4 relative">
      <View className="flex-row justify-between items-center mb-6">
        <Text className="text-2xl font-bold text-text">Members</Text>
      </View>
      
      <MemberList />

      <Link href="/add-member" asChild>
        <TouchableOpacity className="absolute bottom-6 right-6 w-14 h-14 bg-primary rounded-full items-center justify-center shadow-lg">
          <MaterialIcons name="add" size={30} color="#FFFFFF" />
        </TouchableOpacity>
      </Link>
    </View>
  );
}
