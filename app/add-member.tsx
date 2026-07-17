import { Stack } from 'expo-router';
import { MemberForm } from '../features/members/MemberForm';

export default function AddMemberScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Add Member', presentation: 'modal' }} />
      <MemberForm />
    </>
  );
}
