'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { authClient } from '@/lib/api';

export function SignInForm() {
  const [failed, setFailed] = useState(false);

  async function signIn() {
    setFailed(false);
    const { error } = await authClient.signIn.social({
      provider: 'github',
      callbackURL: window.location.origin,
      errorCallbackURL: `${window.location.origin}/sign-in`,
    });
    if (error) setFailed(true);
  }

  return (
    <>
      <Button size="lg" onClick={signIn}>
        Sign in with GitHub
      </Button>
      {failed && (
        <p role="alert" className="text-destructive">
          The API could not be reached. Try again.
        </p>
      )}
    </>
  );
}
