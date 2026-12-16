import { computed } from 'vue';
import type { StudentDetail } from '@/api/types';
import { useSessionStore } from '@/stores/session';
import { useApiQuery } from './useApiQuery';
import { useCurrentPlan } from './useCurrentPlan';

/** The signed-in student's place in the plan chosen in the top bar. */
export function useMyEnrollment() {
  const session = useSessionStore();
  const { planId } = useCurrentPlan();
  const { data, error } = useApiQuery<StudentDetail>(() => (session.role === 'STUDENT' ? '/students/me' : null));
  const enrollmentId = computed(() => data.value?.enrollments.find((e) => e.planId === planId.value)?.id);
  return { enrollmentId, error };
}
