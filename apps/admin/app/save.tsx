'use client';

import {
  useMutation,
  useQueryClient,
  type UseMutationOptions,
} from '@tanstack/react-query';
import { ApiError } from '@/lib/api';

export function useSave<Result, Value>(
  options: UseMutationOptions<Result, Error, Value>
) {
  const queryClient = useQueryClient();
  return useMutation({
    ...options,
    onError: error => {
      // * An ended session is noticed by the owner query, which leads back to sign-in.
      if (error instanceof ApiError && [401, 403].includes(error.status)) {
        void queryClient.invalidateQueries({ queryKey: ['owner'] });
      }
    },
  });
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
      ? `The API answered ${save.error.status}.`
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
