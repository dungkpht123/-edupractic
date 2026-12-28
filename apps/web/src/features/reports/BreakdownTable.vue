<script setup lang="ts">
import { computed } from 'vue';
import type { Items, Metric, ReportBreakdownRow } from '@/api/types';
import DataTable, { type Column } from '@/components/DataTable.vue';
import { formatPercent } from '@/lib/format';
import type { Label } from '@/lib/i18n';

const props = defineProps<{ nameLabel: Label; data: Items<ReportBreakdownRow> | undefined; error?: unknown }>();
const columns = computed<Column[]>(() => [
  { key: 'name', label: props.nameLabel }, { key: 'students', label: 'Sinh viên', align: 'center' }, { key: 'activities', label: 'Hoạt động hoàn thành' },
  { key: 'journals', label: 'Nhật ký đã xác nhận' }, { key: 'evidence', label: 'Minh chứng đã xác nhận' }, { key: 'results', label: 'Kết quả đã tổng hợp' },
]);
const metrics = ['activities', 'journals', 'evidence', 'results'] as const;
const width = (metric: Metric) => (metric.total ? (metric.done / metric.total) * 100 : 0);
</script>

<template>
  <DataTable :columns="columns" :data="data" :error="error" :row-key="(row) => row.id" :min-width="920" empty="Chưa có dữ liệu để thống kê.">
    <template #name="{ row }"><b>{{ row.name }}</b><br /><span class="text-muted">{{ row.sub }}</span></template>
    <template v-for="key in metrics" :key="key" #[key]="{ row }">
      <div class="flex items-center gap-2.5">
        <span class="h-1.5 w-20 shrink-0 overflow-hidden rounded-[20px] bg-track"><span class="block h-full rounded-[20px] bg-brand" :style="{ width: `${width(row[key])}%` }" /></span>
        <span class="whitespace-nowrap"><b>{{ formatPercent(row[key].done, row[key].total) }}</b> <span class="text-muted">({{ row[key].done }}/{{ row[key].total }})</span></span>
      </div>
    </template>
  </DataTable>
</template>
