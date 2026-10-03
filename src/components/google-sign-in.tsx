import { useState } from 'react';

import { dialog } from '@/components/dialog';
import { Button } from '@/components/button';
import { useAuth } from '@/hooks/use-auth';

/**
 * The one sign in button, used by the You tab and the sign in sheet. Closing
 * the browser is not an error, so only real failures show an alert.
 */
export function GoogleSignInButton({
  onSignedIn,
  variant = 'outline',
}: {
  onSignedIn?: () => void;
  /** Filled where signing in is the main thing on the screen. */
  variant?: 'primary' | 'outline';
}) {
  const { signInWithGoogle } = useAuth();
  const [busy, setBusy] = useState(false);

  const signIn = async () => {
    setBusy(true);
    try {
      const result = await signInWithGoogle();
      if (result === 'signed_in') onSignedIn?.();
    } catch (error) {
      dialog.alert('Sign in failed', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      label="Continue with Google"
      icon="logo-google"
      variant={variant}
      onPress={signIn}
      loading={busy}
    />
  );
}
