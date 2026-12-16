<script setup lang="ts">
import type { Items, ReportBreakdownRow, ReportSummary } from '@/api/types';
import BasePanel from '@/components/BasePanel.vue';
import ExportButton from '@/components/ExportButton.vue';
import LoadState from '@/components/LoadState.vue';
import ProgressRow from '@/components/ProgressRow.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { formatDateRange } from '@/lib/format';
import { t } from '@/lib/i18n';
import { pageNamed } from '@/router/navigation';
import BreakdownTable from './BreakdownTable.vue';
import GradeChart from './GradeChart.vue';

const { plan, planPath } = useCurrentPlan();
const { data: summary, error } = useApiQuery<ReportSummary>(planPath('/reports/summary'));
const { data: bySchool, error: schoolError } = useApiQuery<Items<ReportBreakdownRow>>(planPath('/reports/by-school'));
const { data: byGroup, error: groupError } = useApiQuery<Items<ReportBreakdownRow>>(planPath('/reports/by-group'));
</script>

<template>
  <BasePanel v-if="plan" :title="plan.name" :description="`${formatDateRange(plan.startDate, plan.endDate)}. ${t(pageNamed('reports').description)}`">
    <template #actions><ExportButton :path="`/plans/${plan.id}/reports/export`" :query="{ part: 'summary' }" /></template>
    <LoadState v-if="!summary" :error="error" />
    <dl v-else class="grid grid-cols-3 gap-3 tablet:max-w-[640px]">
      <div v-for="item in ([['Sinh viên tham gia', summary.students], ['Cơ sở tiếp nhận', summary.schools], ['Nhóm kiến tập', summary.groups]] as const)" :key="item[0]">
        <dt class="text-sm leading-normal text-muted">{{ t(item[0]) }}</dt>
        <dd class="mt-1 text-[30px] leading-tight font-bold">{{ item[1] }}</dd>
      </div>
    </dl>
  </BasePanel>
  <div v-if="summary" class="grid gap-x-4 desktop:grid-cols-2">
    <BasePanel :title="t('Tiến độ các nội dung kiến tập')">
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
