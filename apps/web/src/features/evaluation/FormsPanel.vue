<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import type { EvaluationRow, Paged, SupervisorKind } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import PlanSummary from '@/components/PlanSummary.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { useListQuery } from '@/composables/useListQuery';
import { useSelection } from '@/composables/useSelection';
import { formatScore } from '@/lib/format';
import { optionsOf, supervisorLabel } from '@/lib/labels';
import { t } from '@/lib/i18n';
import { done, missing, sumOf, total, waiting } from '@/lib/stats';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const { plan, planPath, isOpen } = useCurrentPlan();
const list = useListQuery(['status']);
const kind = ref<SupervisorKind>('LECTURER');
const params = computed(() => (session.role === 'SUPER_ADMIN' ? { ...list.params.value, kind: kind.value } : list.params.value));
const picked = useSelection(() => `${plan.value?.id ?? ''}|${kind.value}|${list.search.value}|${list.sort.value}|${list.dir.value}|${JSON.stringify(list.filters.value)}`);
const { data, error } = useApiQuery<Paged<EvaluationRow>>(planPath('/evaluations'), params);
const stats = computed(() => {
  if (!data.value?.counts) return [];
  const { NOT_STARTED = 0, DRAFT = 0, SUBMITTED = 0 } = data.value.counts;
  return [total('Tổng phiếu đánh giá', sumOf(data.value.counts)), done('Đã nộp phiếu', SUBMITTED), waiting('Đang chấm', DRAFT), missing('Chưa đánh giá', NOT_STARTED)];
});
const columns: Column[] = [
  { key: 'studentCode', label: 'Mã SV', nowrap: true }, { key: 'fullName', label: 'Họ và tên' }, { key: 'groupName', label: 'Nhóm', nowrap: true },
  { key: 'status', label: 'Phiếu đánh giá' }, { key: 'totalScore', label: 'Điểm (thang 10)', align: 'right' }, { key: 'actions', label: 'Thao tác', align: 'right' },
];
</script>

<template>
  <PlanSummary :stats="stats" />
  <p class="mb-3 px-1 text-base leading-relaxed text-muted">{{ t('Chấm theo tiêu chí của kế hoạch. Sau khi nộp, phiếu chỉ sửa được khi cán bộ quản lý mở lại.') }}</p>
  <div v-if="session.role === 'SUPER_ADMIN'" class="mb-3 flex flex-wrap gap-2">
    <BaseButton size="sm" :variant="kind === 'LECTURER' ? 'primary' : 'light'" @click="kind = 'LECTURER'">{{ supervisorLabel('LECTURER') }}</BaseButton>
    <BaseButton size="sm" :variant="kind === 'MENTOR' ? 'primary' : 'light'" @click="kind = 'MENTOR'">{{ supervisorLabel('MENTOR') }}</BaseButton>
  </div>
  <ListToolbar :search="list.search.value" :filtering="list.filtering.value" placeholder="Tìm kiếm trong danh sách (mã SV, họ tên, nhóm...)" :export-path="plan && `/plans/${plan.id}/evaluations/export`" :export-query="params" :selection="picked" :total="data?.meta.total" @search="list.set({ search: $event })" @clear="list.clear()">
    <FilterSelect label="Tất cả tình trạng" :options="optionsOf('evaluation')" :model-value="list.filters.value.status" @update:model-value="list.set({ status: $event })" />
  </ListToolbar>
  <DataTable panel :columns="columns" :data="data" :error="error" :row-key="(row) => row.enrollmentId" empty="Không có sinh viên nào phù hợp." selectable :is-selected="picked.has" @toggle="picked.toggle" @toggle-page="picked.togglePage" @page="list.setPage" @page-size="list.setPageSize" @sort="list.setSort" :sort="list.sort.value" :dir="list.dir.value">
    <template #studentCode="{ row }"><RouterLink :to="{ name: 'students-detail', params: { id: row.enrollmentId } }" class="link">{{ row.studentCode }}</RouterLink></template>
    <template #fullName="{ row }"><b>{{ row.fullName }}</b></template>
    <template #status="{ row }"><StatusPill kind="evaluation" :value="row.status" /></template>
    <template #totalScore="{ row }"><b>{{ formatScore(row.totalScore) }}</b></template>
    <template #actions="{ row }">
      <RouterLink :to="{ name: 'evaluation-detail', params: { id: row.enrollmentId }, query: session.role === 'SUPER_ADMIN' ? { kind } : {} }" class="link text-sm whitespace-nowrap">
        {{ row.status === 'SUBMITTED' || !isOpen ? t('Xem phiếu') : row.status === 'DRAFT' ? t('Chấm tiếp') : t('Chấm phiếu') }}
      </RouterLink>
    </template>
  </DataTable>
</template>
