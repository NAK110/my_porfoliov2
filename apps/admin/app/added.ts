import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

export type Added = { refreshed: boolean };

// * Opens a new Entry's own page, and carries the result of adding it there.
export function useOpenAdded() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  // * A save that answers after the Owner has gone elsewhere must not pull them back.
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  function openAdded(href: string, { refreshed }: Added) {
    if (!here.current) return;
    setLeaving(true);
    queryClient.setQueryData(['added', href], { refreshed });
    router.replace(href);
  }

  return { openAdded, leaving };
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
