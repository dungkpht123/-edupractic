<script setup lang="ts">
import { RouterLink } from 'vue-router';
import type { GroupRow, Items } from '@/api/types';
import BasePanel from '@/components/BasePanel.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { t } from '@/lib/i18n';

const { plan, planPath } = useCurrentPlan();
const { data, error } = useApiQuery<Items<GroupRow>>(planPath('/groups'));
const columns: Column[] = [
  { key: 'name', label: 'Tên nhóm', nowrap: true }, { key: 'studentCount', label: 'Số sinh viên', align: 'right' }, { key: 'hostSchoolName', label: 'Cơ sở tiếp nhận' },
  { key: 'lecturerName', label: 'Giảng viên phụ trách' }, { key: 'mentorName', label: 'Giáo viên cơ sở' },
];
</script>

<template>
  <BasePanel :title="plan?.name" :description="t('Các nhóm bạn tham gia hoặc phụ trách trong đợt này.')">
    <DataTable :columns="columns" :data="data" :error="error" :row-key="(row) => row.id" empty="Bạn chưa được phân vào nhóm nào.">
      <template #name="{ row }"><RouterLink :to="{ name: 'groups-detail', params: { id: row.id } }" class="link">{{ row.name }}</RouterLink></template>
    </DataTable>
  </BasePanel>
</template>
