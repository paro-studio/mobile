import { router } from 'expo-router';

import { Message } from '@/components/message';
import { Screen } from '@/components/screen';

/**
 * Any address the app has no screen for, most likely a mistyped or cut off
 * link. Web links reach the app only for /prompt/ and /profile/ (see
 * intentFilters in app.json), and those match real screens, so this should be
 * rare.
 */
export default function NotFound() {
  return (
    <Screen bottom>
      <Message
        icon="compass-outline"
        title="This page does not exist"
        body="The link may be broken, or what it pointed to was removed."
        action={{ label: 'Go to the feed', onPress: () => router.replace('/') }}
      />
    </Screen>
  );
}
