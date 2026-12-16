import { QueryClient } from '@tanstack/vue-query';
import { ApiError } from '@/api/error';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // An answer from the API will not change by asking again. Only network failures are retried.
      retry: (count, error) => !(error instanceof ApiError) && count < 2,
    },
  },
});
