'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { ApiError, authClient, exportUrl, getOwner } from '@/lib/api';
import { AchievementsEditor } from './achievements';
import { CompanyWorkEditor } from './company-work';
import { ContactLinksEditor } from './contact-links';
import { EducationEditor } from './education';
import { PersonalProjectsEditor } from './personal-projects';
import { ProfileEditor } from './profile-form';
import { RolesEditor } from './roles';
import { SectionsEditor } from './sections';
import { SkillGroupsEditor } from './skill-groups';
import { TechnologiesEditor } from './technologies';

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
    <main className="mx-auto flex max-w-xl flex-col items-start gap-6 px-6 py-8">
      <header className="flex w-full flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Portal</h1>
        <a
          href={process.env.NEXT_PUBLIC_SITE_URL}
          target="_blank"
          className="underline underline-offset-4 pointer-coarse:py-3"
        >
          View site
        </a>
      </header>
      {owner.isPending && <p className="text-muted-foreground">Loading…</p>}
      {owner.isError && (
        <p role="alert">The API could not be reached. Reload to try again.</p>
      )}
      {owner.data && (
        <>
          <ProfileEditor />
          <ContactLinksEditor />
          <SectionsEditor />
          <RolesEditor />
          <CompanyWorkEditor />
          <PersonalProjectsEditor />
          <TechnologiesEditor />
          <SkillGroupsEditor />
          <EducationEditor />
          <AchievementsEditor />
          <div className="flex w-full flex-col items-start gap-2 border-t pt-4">
            <p className="text-sm text-muted-foreground">
              A copy of all your content, hidden Entries included.
            </p>
            <a
              href={exportUrl}
              download
              className="underline underline-offset-4 pointer-coarse:py-3"
            >
              Download all content
            </a>
          </div>
          <div className="flex w-full flex-wrap items-center justify-between gap-2 border-t pt-4">
            <p className="text-sm text-muted-foreground">
              Signed in as {owner.data.name}.
            </p>
            <Button
              variant="outline"
              size="lg"
              className="pointer-coarse:h-11"
              onClick={signOut}
            >
              Sign out
            </Button>
          </div>
        </>
      )}
    </main>
  );
}
