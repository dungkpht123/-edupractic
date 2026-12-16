import { defineStore } from 'pinia';
import { ref } from 'vue';

const KEY = 'edupractic.plan';

/** Only the chosen id lives here. The plan itself is server data, see useCurrentPlan. */
export const usePlanStore = defineStore('plan', () => {
  const selectedId = ref(sessionStorage.getItem(KEY));
  function select(id: string) {
    selectedId.value = id;
    sessionStorage.setItem(KEY, id);
  }
  function clear() {
    selectedId.value = null;
    sessionStorage.removeItem(KEY);
  }
  return { selectedId, select, clear };
});
