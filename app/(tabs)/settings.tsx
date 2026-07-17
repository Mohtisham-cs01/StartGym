import { View, Text, ScrollView } from 'react-native';
import { SettingsForm } from '../../features/settings/SettingsForm';
import { Card } from '../../components/Card';

export default function SettingsScreen() {
  return (
    <ScrollView className="flex-1 bg-background p-4">
      <Text className="text-2xl font-bold text-text mb-6">Settings</Text>
      <Card>
        <SettingsForm />
      </Card>
    </ScrollView>
  );
}
