<script setup lang="ts">
import { RouterLink } from 'vue-router';
import type { GroupRow, Items } from '@/api/types';
import DataTable, { type Column } from '@/components/DataTable.vue';
import PlanSummary from '@/components/PlanSummary.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { t } from '@/lib/i18n';

const { planPath } = useCurrentPlan();
const { data, error } = useApiQuery<Items<GroupRow>>(planPath('/groups'));
const columns: Column[] = [
  { key: 'name', label: 'Tên nhóm', nowrap: true }, { key: 'studentCount', label: 'Số sinh viên', align: 'center' }, { key: 'hostSchoolName', label: 'Cơ sở tiếp nhận' },
  { key: 'lecturerName', label: 'Giảng viên phụ trách' }, { key: 'mentorName', label: 'Giáo viên cơ sở' },
];
</script>

<template>
  <PlanSummary />
  <p class="mb-3 px-1 text-base leading-relaxed text-muted">{{ t('Các nhóm bạn tham gia hoặc phụ trách trong đợt này.') }}</p>
  <DataTable panel :columns="columns" :data="data" :error="error" :row-key="(row) => row.id" empty="Bạn chưa được phân vào nhóm nào.">
    <template #name="{ row }"><RouterLink :to="{ name: 'groups-detail', params: { id: row.id } }" class="link">{{ row.name }}</RouterLink></template>
  </DataTable>
</template>
