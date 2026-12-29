import { computed, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { EVERYTHING } from '@/api/client';
import type { Paged, PlanRow, PlanStatus } from '@/api/types';
import { usePlanStore } from '@/stores/plan';
import { useSessionStore } from '@/stores/session';
import { useApiQuery } from './useApiQuery';

const preferred: PlanStatus[] = ['PUBLISHED', 'APPROVED', 'SUBMITTED', 'DRAFT', 'CLOSED', 'CANCELLED'];

/** The top bar follows the record on screen, so a link or Back never shows one plan and reads or writes another. */
export function useRecordPlan(planId: MaybeRefOrGetter<string | undefined>) {
  const store = usePlanStore();
  watch(() => toValue(planId), (id) => { if (id) store.select(id); }, { immediate: true });
}

/** The plan chosen in the top bar. Until the user chooses, the running one is used. */
export function useCurrentPlan() {
  const session = useSessionStore();
  const store = usePlanStore();
  const picksPlan = computed(() => !!session.role && session.role !== 'ADMIN');
  const { data, isLoading } = useApiQuery<Paged<PlanRow>>(() => (picksPlan.value ? '/plans' : null), { pageSize: EVERYTHING });
  const plans = computed(() => data.value?.data ?? []);
  const plan = computed(
    () =>
      plans.value.find((p) => p.id === store.selectedId)
      ?? [...plans.value].sort((a, b) => preferred.indexOf(a.status) - preferred.indexOf(b.status))[0],
  );
  const planId = computed(() => plan.value?.id ?? null);
  /** Path below the current plan, for useApiQuery. */
  const planPath = (suffix: string) => () => (planId.value ? `/plans/${planId.value}${suffix}` : null);

  return {
    plans, plan, planId, planPath, isLoading: computed(() => picksPlan.value && isLoading.value),
    select: store.select,
    isOpen: computed(() => plan.value?.status === 'PUBLISHED'),
    isWorking: computed(() => plan.value?.status === 'PUBLISHED' || plan.value?.status === 'APPROVED'),
  };
}
