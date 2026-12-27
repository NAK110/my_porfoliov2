'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { ApiError, authClient, getOwner } from '@/lib/api';

export default function Home() {
  const router = useRouter();
  const queryClient = useQueryClient();
  // * The query runs again when the window regains focus, so an expired session is noticed.
  const owner = useQuery({
    queryKey: ['owner'],
    queryFn: getOwner,
    retry: false,
  });
  const status =
    owner.error instanceof ApiError ? owner.error.status : undefined;
  const signedOut = status === 401 || status === 403;

  useEffect(() => {
    if (!signedOut) return;
    queryClient.removeQueries();
    router.replace(
      status === 403 ? '/sign-in?error=account_not_allowed' : '/sign-in'
    );
  }, [signedOut, status, queryClient, router]);

  async function signOut() {
    const { error } = await authClient.signOut();
    if (error) return;
    queryClient.removeQueries();
    router.replace('/sign-in');
  }

  if (signedOut) return null;

  return (
    <main className="mx-auto flex max-w-xl flex-col items-start gap-4 px-6 py-12">
      <h1 className="text-2xl font-semibold">Portal</h1>
      {owner.isPending && <p className="text-muted-foreground">Loading…</p>}
      {owner.isError && (
        <p role="alert">The API could not be reached. Reload to try again.</p>
      )}
      {owner.data && (
        <>
          <p>Signed in as {owner.data.name}.</p>
          <Button variant="outline" size="lg" onClick={signOut}>
            Sign out
          </Button>
        </>
      )}
    </main>
  );
}
