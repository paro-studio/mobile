import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { FloatingBack } from '@/components/floating-back';
import { ProfileView } from '@/components/profile-view';
import { useTheme } from '@/hooks/use-theme';

/** A creator's public profile. Anyone can open it, signed in or not. */
export default function ProfileScreen() {
  const colors = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ProfileView userId={id} />
      <FloatingBack />
    </View>
  );
}
