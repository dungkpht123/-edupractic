import { ref, watch } from 'vue';
import type { Query } from '@/api/client';

/** Chosen rows of one list. The same filters keep the choice across pages. A new filter, plan or role clears it. */
export function useSelection(resetKey: () => string) {
  const mode = ref<'pick' | 'all'>('pick');
  const ids = ref<string[]>([]);
  const exclude = ref<string[]>([]);

  function clear() {
    mode.value = 'pick';
    ids.value = [];
    exclude.value = [];
  }
  watch(resetKey, clear);

  function has(key: string) {
    return mode.value === 'all' ? !exclude.value.includes(key) : ids.value.includes(key);
  }
  function toggle(key: string) {
    if (mode.value === 'all') {
      exclude.value = exclude.value.includes(key) ? exclude.value.filter((id) => id !== key) : [...exclude.value, key];
      return;
    }
    ids.value = ids.value.includes(key) ? ids.value.filter((id) => id !== key) : [...ids.value, key];
  }
  function togglePage(keys: string[], on: boolean) {
    if (mode.value === 'all') {
      exclude.value = on ? exclude.value.filter((id) => !keys.includes(id)) : [...new Set([...exclude.value, ...keys])];
      return;
    }
    ids.value = on ? [...new Set([...ids.value, ...keys])] : ids.value.filter((id) => !keys.includes(id));
  }
  function selectAll() {
    mode.value = 'all';
    ids.value = [];
    exclude.value = [];
  }
  function count(total: number) {
    return mode.value === 'all' ? Math.max(0, total - exclude.value.length) : ids.value.length;
  }
  /** all = the filtered set. page = the page on screen. selected = the ticks, including “all except these”. */
  function fileQuery(scope: 'all' | 'page' | 'selected'): Query {
    if (scope === 'page') return { scope: 'page' };
    if (scope !== 'selected') return { scope: 'all' };
    if (mode.value === 'all') return { scope: 'all', exclude: exclude.value.join(',') || undefined };
    return { scope: 'selected', ids: ids.value.join(',') || undefined };
  }
  return { has, toggle, togglePage, selectAll, clear, count, fileQuery };
}

export type Selection = ReturnType<typeof useSelection>;
