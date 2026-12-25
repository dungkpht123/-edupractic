import { useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { api, type Query } from '@/api/client';
import { lang } from '@/lib/i18n';
import { useSessionStore } from '@/stores/session';

/** Reads one GET endpoint. A null path means "not yet", so nothing is requested. `refreshMs` asks again on its own, for screens where other people write. */
export function useApiQuery<T>(path: MaybeRefOrGetter<string | null>, query: MaybeRefOrGetter<Query> = {}, refreshMs?: number) {
  const session = useSessionStore();
  return useQuery<T>({
    // Account, role and language are part of the key, because they change what the API returns.
    queryKey: computed(() => [toValue(path), session.user?.id ?? null, session.role, toValue(query), lang.value]),
    queryFn: () => api.get<T>(toValue(path)!, toValue(query)),
    enabled: computed(() => toValue(path) !== null),
    refetchInterval: refreshMs,
    // Keeps the rows on screen while the next page or filter loads, but never shows another account or record.
    placeholderData: (previous: T | undefined, previousQuery: { queryKey: readonly unknown[] } | undefined) =>
      previousQuery?.queryKey[0] === toValue(path)
      && previousQuery?.queryKey[1] === (session.user?.id ?? null)
      && previousQuery?.queryKey[2] === session.role
        ? previous
        : undefined,
  } as never);
}
