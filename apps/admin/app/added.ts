import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export type Added = { refreshed: boolean };

// * Opens a new Entry's own page, and carries the result of adding it there.
export function useOpenAdded() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return (href: string, { refreshed }: Added) => {
    queryClient.setQueryData(['added', href], { refreshed });
    router.replace(href);
  };
}

export function useAdded(href: string) {
  const queryClient = useQueryClient();
  const [added, setAdded] = useState(() =>
    queryClient.getQueryData<Added>(['added', href])
  );
  // * Read once, so a later visit does not announce the add again.
  useEffect(
    () => queryClient.removeQueries({ queryKey: ['added', href] }),
    [queryClient, href]
  );

  return { added, clear: () => setAdded(undefined) };
}

export const newestId = (entries: { id: number }[]) =>
  Math.max(...entries.map(({ id }) => id));
