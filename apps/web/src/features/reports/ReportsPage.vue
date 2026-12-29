<script setup lang="ts">
import { computed } from 'vue';
import type { Items, ReportBreakdownRow, ReportSummary } from '@/api/types';
import BasePanel from '@/components/BasePanel.vue';
import BaseTabs from '@/components/BaseTabs.vue';
import ExportButton from '@/components/ExportButton.vue';
import LoadState from '@/components/LoadState.vue';
import PlanSummary from '@/components/PlanSummary.vue';
import ProgressRow from '@/components/ProgressRow.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { t } from '@/lib/i18n';
import { done, total } from '@/lib/stats';
import { useTab } from '@/composables/useListQuery';
import { useSessionStore } from '@/stores/session';
import BreakdownTable from './BreakdownTable.vue';
import GradeChart from './GradeChart.vue';
import HomeworkStatsTab from './HomeworkStatsTab.vue';

const session = useSessionStore();
const isLecturer = computed(() => session.role === 'LECTURER');
const tab = useTab(() => ['plan', 'homework'] as const);
const { plan, planPath } = useCurrentPlan();
const { data: summary, error } = useApiQuery<ReportSummary>(planPath('/reports/summary'));
const stats = computed(() => {
  if (!summary.value) return [];
  const { students, progress } = summary.value;
  const of = (key: string) => progress.find((metric) => metric.key === key)!;
  const ratio = (key: string) => `${of(key).done}/${of(key).total}`;
  return [total('Sinh viên tham gia', students), done('Hoạt động hoàn thành', ratio('activities')), done('Minh chứng xác nhận', ratio('evidence')), done('Đã có kết quả', ratio('results'))];
});
const { data: bySchool, error: schoolError } = useApiQuery<Items<ReportBreakdownRow>>(planPath('/reports/by-school'));
const { data: byGroup, error: groupError } = useApiQuery<Items<ReportBreakdownRow>>(planPath('/reports/by-group'));
</script>

<template>
  <BaseTabs v-if="isLecturer" v-model="tab" :tabs="[{ value: 'plan', label: 'Báo cáo đợt' }, { value: 'homework', label: 'Nộp bài cả năm' }]" />
  <HomeworkStatsTab v-if="isLecturer && tab === 'homework'" />
  <template v-else>
    <PlanSummary :stats="stats" />
    <LoadState v-if="!summary" :error="error" />
    <div v-else class="grid gap-x-4 desktop:grid-cols-2">
      <BasePanel :title="t('Tiến độ các nội dung kiến tập')">
        <template v-if="plan" #actions><ExportButton :path="`/plans/${plan.id}/reports/export`" :query="{ part: 'summary' }" /></template>
        <div class="grid gap-[17px]"><ProgressRow v-for="metric in summary.progress" :key="metric.key" :metric="metric" /></div>
      </BasePanel>
      <BasePanel :title="t('Phân bố xếp loại')" :description="t('Theo {count} kết quả đã tổng hợp.', { count: summary.grades.reduce((sum, g) => sum + g.count, 0) })">
        <GradeChart :grades="summary.grades" />
      </BasePanel>
    </div>
    <BasePanel :title="t('Theo cơ sở tiếp nhận')">
      <template v-if="plan" #actions><ExportButton :path="`/plans/${plan.id}/reports/export`" :query="{ part: 'school' }" /></template>
      <BreakdownTable name-label="Cơ sở tiếp nhận" :data="bySchool" :error="schoolError" />
    </BasePanel>
    <BasePanel :title="t('Theo nhóm')">
      <template v-if="plan" #actions><ExportButton :path="`/plans/${plan.id}/reports/export`" :query="{ part: 'group' }" /></template>
      <BreakdownTable name-label="Nhóm" :data="byGroup" :error="groupError" />
    </BasePanel>
  </template>
</template>
