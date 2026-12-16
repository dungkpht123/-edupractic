import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

const sizes = [10, 20, 50, 100];

/** Search, filters, page and tab live in the URL, so reload, Back and shared links keep them. */
export function useListQuery<F extends string = never>(filterKeys: readonly F[] = []) {
  const route = useRoute();
  const router = useRouter();
  const read = (key: string) => (typeof route.query[key] === 'string' ? (route.query[key] as string) : '');

  const page = computed(() => Math.max(1, Number(read('page')) || 1));
  const pageSize = computed(() => (sizes.includes(Number(read('pageSize'))) ? Number(read('pageSize')) : 20));
  const search = computed(() => read('search'));
  const sort = computed(() => read('sort'));
  const dir = computed(() => (read('dir') === 'desc' ? 'desc' : 'asc'));
  const filters = computed(() => Object.fromEntries(filterKeys.map((key) => [key, read(key)])) as Record<F, string>);
  const filtering = computed(() => Object.values(filters.value).some(Boolean));
  const params = computed(() => ({
    search: search.value, page: page.value, pageSize: pageSize.value, sort: sort.value || undefined, dir: sort.value ? dir.value : undefined, ...filters.value,
  }));

  function replace(patch: Record<string, string | number>) {
    const merged = { ...route.query, ...patch };
    const next: Record<string, string> = {};
    for (const [key, value] of Object.entries(merged)) {
      if (value === undefined || value === null || value === '') continue;
      if (key === 'page' && Number(value) === 1) continue;
      if (key === 'pageSize' && Number(value) === 20) continue;
      if (key === 'dir' && !merged.sort) continue;
      next[key] = String(value);
    }
    void router.replace({ query: next });
  }
  return {
    page, pageSize, search, sort, dir, filters, filtering, params,
    setPage: (value: number) => replace({ page: value }),
    setPageSize: (value: number) => replace({ pageSize: value, page: 1 }),
    setSort: (key: string) => replace({ sort: key, dir: sort.value === key && dir.value === 'asc' ? 'desc' : 'asc', page: 1 }),
    /** Any other change starts again from the first page. */
    set: (patch: Partial<Record<F | 'search', string>>) => replace({ ...(patch as Record<string, string>), page: 1 }),
    clear: () => {
      const tab = route.query.tab;
      void router.replace({ query: typeof tab === 'string' && tab ? { tab } : {} });
    },
  };
}

export function useTab<T extends string>(tabs: () => readonly T[]) {
  const route = useRoute();
  const router = useRouter();
  return computed<T>({
    get: () => tabs().find((tab) => tab === route.query.tab) ?? tabs()[0]!,
    // The filters of one tab mean nothing on another.
    set: (tab) => void router.replace({ query: tab === tabs()[0] ? {} : { tab } }),
  });
}
