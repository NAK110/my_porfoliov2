'use client';

import {
  useMutation,
  useQueryClient,
  type UseMutationOptions,
} from '@tanstack/react-query';
import { ApiError, sessionEnded } from '@/lib/api';

export function useSave<Result, Value>(
  options: UseMutationOptions<Result, Error, Value>
) {
  const queryClient = useQueryClient();
  return useMutation({
    ...options,
    onError: error => {
      // * An ended session is noticed by the owner query, which leads back to sign-in.
      if (sessionEnded(error)) {
        void queryClient.invalidateQueries({ queryKey: ['owner'] });
      }
    },
  });
}

// * A change to a list, which answers the whole list as it is now stored.
export function useListChange<Value, Saved extends { refreshed: boolean }>(
  queryKey: string,
  list: (saved: Saved) => unknown,
  change: (value: Value) => Promise<Saved>,
  after?: (saved: Saved) => void
) {
  const queryClient = useQueryClient();
  return useSave({
    mutationFn: change,
    onSuccess: saved => {
      queryClient.setQueryData([queryKey], list(saved));
      after?.(saved);
    },
    // * The list has changed elsewhere, so it is fetched again before another try.
    onSettled: (_saved, error) => {
      if (!(error instanceof ApiError)) return;
      const stale =
        error.status === 404 ||
        error.status === 409 ||
        (error.status === 400 && Object.keys(error.fields).length === 0);
      if (stale) {
        void queryClient.invalidateQueries({ queryKey: [queryKey] });
      }
    },
  });
}

// * The new order while it is being saved, so that a dropped row does not jump back.
export function inOrder<Key, Item>(
  items: Item[],
  keyOf: (item: Item) => Key,
  order: { isPending: boolean; variables: Key[] | undefined }
) {
  const { isPending, variables } = order;
  if (!isPending || !variables) return items;
  return [...items].sort(
    (a, b) => variables.indexOf(keyOf(a)) - variables.indexOf(keyOf(b))
  );
}

export function fieldErrorsOf(error: Error | null) {
  return error instanceof ApiError ? error.fields : {};
}

export function SaveResult({
  save,
  wrongLabels = [],
}: {
  save: {
    error: Error | null;
    data: { refreshed: boolean } | undefined;
  };
  wrongLabels?: string[];
}) {
  const failure =
    save.error instanceof ApiError
      ? // * A conflict carries the API's own words, which say what is in the way.
        save.error.status === 409 && save.error.reason
        ? `${save.error.reason}.`
        : `The API answered ${save.error.status}.`
      : 'The API could not be reached.';

  return (
    <>
      {save.error && (
        <p role="alert" className="text-destructive">
          {wrongLabels.length > 0
            ? `Not saved. Check: ${wrongLabels.join(', ')}.`
            : `Not saved. ${failure} Try again.`}
        </p>
      )}
      {save.data?.refreshed === false && (
        <p role="alert">
          Saved, but the public site could not be refreshed. It refreshes itself
          about once an hour.
        </p>
      )}
      <p role="status">
        {save.data?.refreshed && 'Saved. The public site is up to date.'}
      </p>
    </>
  );
}
