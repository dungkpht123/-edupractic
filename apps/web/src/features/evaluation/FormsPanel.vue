<script setup lang="ts">
import { RouterLink } from 'vue-router';
import type { EvaluationRow, Paged } from '@/api/types';
import BasePanel from '@/components/BasePanel.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import ExportButton from '@/components/ExportButton.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { useListQuery } from '@/composables/useListQuery';
import { useSelection } from '@/composables/useSelection';
import { formatScore } from '@/lib/format';
import { optionsOf } from '@/lib/labels';
import { t } from '@/lib/i18n';

const { plan, planPath, isOpen } = useCurrentPlan();
const list = useListQuery(['status']);
const picked = useSelection(() => `${plan.value?.id ?? ''}|${list.search.value}|${list.sort.value}|${list.dir.value}|${JSON.stringify(list.filters.value)}`);
const { data, error } = useApiQuery<Paged<EvaluationRow>>(planPath('/evaluations'), list.params);
const columns: Column[] = [
  { key: 'studentCode', label: 'Mã SV', nowrap: true }, { key: 'fullName', label: 'Họ và tên' }, { key: 'groupName', label: 'Nhóm', nowrap: true },
  { key: 'status', label: 'Phiếu đánh giá' }, { key: 'totalScore', label: 'Điểm (thang 10)', align: 'right' }, { key: 'actions', label: 'Thao tác', align: 'right' },
];
</script>

<template>
  <BasePanel :title="plan?.name" :description="t('Chấm theo tiêu chí của kế hoạch. Sau khi nộp, phiếu chỉ sửa được khi cán bộ quản lý mở lại.')">
    <ListToolbar :search="list.search.value" @search="list.set({ search: $event })" @clear="list.clear()">
      <FilterSelect label="Tất cả tình trạng" :options="optionsOf('evaluation')" :model-value="list.filters.value.status" @update:model-value="list.set({ status: $event })" />
      <ExportButton v-if="plan" :path="`/plans/${plan.id}/evaluations/export`" :query="list.params.value" :selection="picked" :total="data?.meta.total" />
    </ListToolbar>
    <DataTable :columns="columns" :data="data" :error="error" :row-key="(row) => row.enrollmentId" empty="Không có sinh viên nào phù hợp." selectable :is-selected="picked.has" @toggle="picked.toggle" @toggle-page="picked.togglePage" @page="list.setPage" @page-size="list.setPageSize" @sort="list.setSort" :sort="list.sort.value" :dir="list.dir.value">
      <template #studentCode="{ row }"><RouterLink :to="{ name: 'students-detail', params: { id: row.enrollmentId } }" class="link">{{ row.studentCode }}</RouterLink></template>
      <template #fullName="{ row }"><b>{{ row.fullName }}</b></template>
      <template #status="{ row }"><StatusPill kind="evaluation" :value="row.status" /></template>
      <template #totalScore="{ row }"><b>{{ formatScore(row.totalScore) }}</b></template>
      <template #actions="{ row }">
        <RouterLink :to="{ name: 'evaluation-detail', params: { id: row.enrollmentId } }" class="link text-sm whitespace-nowrap">
          {{ row.status === 'SUBMITTED' || !isOpen ? t('Xem phiếu') : row.status === 'DRAFT' ? t('Chấm tiếp') : t('Chấm phiếu') }}
        </RouterLink>
      </template>
    </DataTable>
  </BasePanel>
</template>
