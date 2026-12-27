'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { mayLeave, UnsavedDialog } from '@/app/unsaved';
import { ApiError, authClient, getOwner } from '@/lib/api';
import { PortalHeader } from './portal-header';
import { PortalSidebar } from './portal-sidebar';

export function Shell({
  defaultOpen,
  children,
}: {
  defaultOpen: boolean;
  children: ReactNode;
}) {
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
    if (!mayLeave(() => void signOut())) return;
    const { error } = await authClient.signOut();
    if (error) return;
    queryClient.removeQueries();
    router.replace('/sign-in');
  }

  if (signedOut) return null;

  return (
    <TooltipProvider>
      <SidebarProvider defaultOpen={defaultOpen}>
        <PortalSidebar />
        <SidebarInset className="min-w-0">
          <PortalHeader owner={owner.data?.name} onSignOut={signOut} />
          <div className="flex w-full max-w-4xl flex-col gap-6 px-4 py-6 md:px-8">
            {owner.isPending && (
              <p className="text-muted-foreground">Loading…</p>
            )}
            {owner.isError && (
              <p role="alert">
                The API could not be reached. Reload to try again.
              </p>
            )}
            {owner.data && children}
          </div>
        </SidebarInset>
        <UnsavedDialog />
      </SidebarProvider>
    </TooltipProvider>
  );
}
