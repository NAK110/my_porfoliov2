'use client';

import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { ThemeProvider } from 'next-themes';
import { useState, type ReactNode } from 'react';
import { sessionEnded } from '@/lib/api';

function createQueryClient() {
  const queryClient: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      // * Each page fetches its own content, so any of them may be first to meet an ended session.
      onError: (error, query) => {
        if (sessionEnded(error) && query.queryKey[0] !== 'owner') {
          void queryClient.invalidateQueries({ queryKey: ['owner'] });
        }
      },
    }),
    defaultOptions: {
      queries: {
        retry: (failures, error) => !sessionEnded(error) && failures < 3,
      },
    },
  });
  return queryClient;
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      disableTransitionOnChange
    >
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </ThemeProvider>
  );
}
