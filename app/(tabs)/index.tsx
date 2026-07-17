import { View, Text, ActivityIndicator } from 'react-native';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { db } from '../../db/client';
import migrations from '../../drizzle/migrations';
import { useEffect, useState } from 'react';
import { settings, expenseCategories } from '../../db/schema';
import { count } from 'drizzle-orm';
import { Card } from '../../components/Card';
import { useGymStore } from '../../store/useGymStore';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

export default function DashboardScreen() {
  const { success, error } = useMigrations(db, migrations);
  const [isSeeding, setIsSeeding] = useState(true);

  useEffect(() => {
    if (success) {
      seedDatabase().finally(() => setIsSeeding(false));
    }
  }, [success]);

  const seedDatabase = async () => {
    try {
      const settingsCount = await db.select({ value: count() }).from(settings);
      if (settingsCount[0].value === 0) {
        await db.insert(settings).values({});
      }

      const categoriesCount = await db.select({ value: count() }).from(expenseCategories);
      if (categoriesCount[0].value === 0) {
        await db.insert(expenseCategories).values([
          { name: 'Rent' },
          { name: 'Electricity' },
          { name: 'Equipment Purchase' },
          { name: 'Equipment Repair' },
          { name: 'Cleaning' },
          { name: 'Miscellaneous' },
        ]);
      }
    } catch (e) {
      console.error('Error seeding DB:', e);
    }
  };

  if (error) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <Text className="text-danger">Migration error: {error.message}</Text>
      </View>
    );
  }

  if (!success || isSeeding) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator size="large" color="#4F46E5" />
        <Text className="mt-4 text-textSecondary">Loading database...</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 p-4 bg-background">
      <Text className="text-2xl font-bold text-text mb-4">Dashboard</Text>
      <Card>
        <Text className="text-textSecondary">Total Members</Text>
        <Text className="text-3xl font-bold text-text">0</Text>
      </Card>
    </View>
  );
}
