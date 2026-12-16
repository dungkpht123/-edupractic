<script setup lang="ts">
import type { Items, PlanHistoryRow } from '@/api/types';
import BasePanel from '@/components/BasePanel.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { formatDateTime } from '@/lib/format';
import { t } from '@/lib/i18n';

const props = defineProps<{ planId: string }>();
const { data, error } = useApiQuery<Items<PlanHistoryRow>>(`/plans/${props.planId}/history`);
const columns: Column[] = [
  { key: 'at', label: 'Thời điểm', nowrap: true }, { key: 'actor', label: 'Người thực hiện' }, { key: 'status', label: 'Chuyển trạng thái' }, { key: 'comment', label: 'Lý do' },
];
</script>

<template>
  <BasePanel :title="t('Lịch sử trạng thái')">
    <DataTable :columns="columns" :data="data" :error="error" :row-key="(row) => row.id" empty="Kế hoạch chưa từng được trình duyệt.">
      <template #at="{ row }">{{ formatDateTime(row.at) }}</template>
      <template #status="{ row }">
        <span class="inline-flex items-center gap-1.5"><template v-if="row.fromStatus"><StatusPill kind="plan" :value="row.fromStatus" /> → </template><StatusPill kind="plan" :value="row.toStatus" /></span>
      </template>
    </DataTable>
  </BasePanel>
</template>
