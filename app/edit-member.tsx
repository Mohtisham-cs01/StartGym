import { Stack, useLocalSearchParams } from 'expo-router';
import { EditMemberForm } from '../features/members/EditMemberForm';
import { View, Text } from 'react-native';

export default function EditMemberScreen() {
  const { id } = useLocalSearchParams();
  const memberId = Number(id);

  if (!memberId || isNaN(memberId)) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <Text className="text-textSecondary">Invalid Member ID</Text>
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Edit Member', presentation: 'modal' }} />
      <EditMemberForm memberId={memberId} />
    </>
  );
}
