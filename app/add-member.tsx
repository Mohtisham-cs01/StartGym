import { View } from 'react-native';
import { Stack } from 'expo-router';
import { MemberForm } from '../features/members/MemberForm';
import { AppHeader } from '../components/AppHeader';
import { useAppTheme } from '../constants/theme';

export default function AddMemberScreen() {
  const { colors } = useAppTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ headerShown: false, presentation: 'modal' }} />
      <AppHeader title="Add Member" showBack backIcon="close" />
      <MemberForm />
    </View>
  );
}
