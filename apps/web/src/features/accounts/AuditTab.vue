<script setup lang="ts">
import type { AuditRow, Paged } from '@/api/types';
import BasePanel from '@/components/BasePanel.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import ExportButton from '@/components/ExportButton.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { useListQuery } from '@/composables/useListQuery';
import { useSelection } from '@/composables/useSelection';
import { formatDateTime } from '@/lib/format';
import { roleShort } from '@/lib/labels';
import { t } from '@/lib/i18n';

const list = useListQuery();
const picked = useSelection(() => `${list.search.value}|${JSON.stringify(list.filters.value)}`);
const { data, error } = useApiQuery<Paged<AuditRow>>('/audit-logs', list.params);
const columns: Column[] = [
  { key: 'at', label: 'Thời điểm', nowrap: true }, { key: 'actor', label: 'Người thực hiện' }, { key: 'label', label: 'Thao tác' }, { key: 'reason', label: 'Lý do' },
];
</script>

<template>
  <BasePanel :title="t('Nhật ký hệ thống')" :description="t('Ghi lại các thao tác quan trọng. Nhật ký không sửa hoặc xóa được.')">
    <ListToolbar :search="list.search.value" @search="list.set({ search: $event })" @clear="list.clear()">
      <ExportButton path="/audit-logs/export" :query="list.params.value" :selection="picked" :total="data?.meta.total" />
    </ListToolbar>
    <DataTable :columns="columns" :data="data" :error="error" :row-key="(row) => row.id" empty="Không có thao tác nào phù hợp." selectable :is-selected="picked.has" @toggle="picked.toggle" @toggle-page="picked.togglePage" @page="list.setPage" @page-size="list.setPageSize" @sort="list.setSort" :sort="list.sort.value" :dir="list.dir.value">
      <template #at="{ row }">{{ formatDateTime(row.at) }}</template>
      <template #actor="{ row }"><b>{{ row.actor }}</b><span v-if="row.actorRole" class="block text-muted">{{ roleShort(row.actorRole) }}</span></template>
    </DataTable>
  </BasePanel>
</template>
