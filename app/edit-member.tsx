import { Stack, useLocalSearchParams } from 'expo-router';
import { EditMemberForm } from '../features/members/EditMemberForm';
import { View, Text } from 'react-native';
import { AppHeader } from '../components/AppHeader';
import { useAppTheme } from '../constants/theme';

export default function EditMemberScreen() {
  const { id } = useLocalSearchParams();
  const memberId = Number(id);
  const { colors } = useAppTheme();

  if (!memberId || isNaN(memberId)) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <Stack.Screen options={{ headerShown: false, presentation: 'modal' }} />
        <AppHeader title="Edit Member" showBack backIcon="close" />
        <View className="flex-1 items-center justify-center">
          <Text style={{ color: colors.textSecondary }}>Invalid Member ID</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ headerShown: false, presentation: 'modal' }} />
      <AppHeader title="Edit Member" showBack backIcon="close" />
      <EditMemberForm memberId={memberId} />
    </View>
  );
}
