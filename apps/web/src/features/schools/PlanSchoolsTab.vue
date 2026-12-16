<script setup lang="ts">
import { computed } from 'vue';
import type { Items, PlanSchoolRow } from '@/api/types';
import NoPlan from '@/components/NoPlan.vue';
import PlanSummary from '@/components/PlanSummary.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { t } from '@/lib/i18n';
import { done, missing, total, waiting } from '@/lib/stats';
import PlanSchoolsPanel from './PlanSchoolsPanel.vue';

const { plan, planPath } = useCurrentPlan();
const { data } = useApiQuery<Items<PlanSchoolRow>>(planPath('/host-schools'));
const stats = computed(() => {
  if (!data.value) return [];
  const withStatus = (status: PlanSchoolRow['status']) => data.value!.data.filter((row) => row.status === status);
  const taking = withStatus('CONFIRMED');
  return [
    total('Cơ sở trong đợt', data.value.data.length), done('Đang tiếp nhận', taking.length, t('{count} chỗ', { count: taking.reduce((sum, row) => sum + row.quota, 0) })),
    waiting('Chờ xác nhận', withStatus('PENDING').length), missing('Từ chối', withStatus('DECLINED').length),
  ];
});
</script>

<template>
  <template v-if="plan">
    <PlanSummary :stats="stats" />
    <PlanSchoolsPanel :plan="plan" :title="t('Cơ sở tiếp nhận trong đợt')" />
  </template>
  <NoPlan v-else />
</template>
