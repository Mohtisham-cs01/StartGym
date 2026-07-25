import { Stack } from 'expo-router';
import { View } from 'react-native';
import { AppHeader } from '../components/AppHeader';
import { useAppTheme } from '../constants/theme';
import { GymInfoForm } from '../features/settings/GymInfoForm';

export default function GymInfoScreen() {
  const { colors } = useAppTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ headerShown: false }} />
      <AppHeader title="Gym Information" subtitle="Update your gym details" showBack backIcon="close" />
      <GymInfoForm />
    </View>
  );
}