<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import type { HostSchoolRow, Paged } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import RowActions from '@/components/RowActions.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { useListQuery } from '@/composables/useListQuery';
import { useSelection } from '@/composables/useSelection';
import { t } from '@/lib/i18n';
import { useSessionStore } from '@/stores/session';
import SchoolForm from './SchoolForm.vue';

const session = useSessionStore();
const isManager = computed(() => session.acts('MANAGER'));
const list = useListQuery();
const picked = useSelection(() => `${session.role}|${list.search.value}|${list.sort.value}|${list.dir.value}`);
const { data, error } = useApiQuery<Paged<HostSchoolRow>>('/host-schools', list.params);
const columns = computed<Column[]>(() => [
  { key: 'code', label: 'Mã cơ sở', nowrap: true, sort: true }, { key: 'name', label: 'Tên cơ sở', sort: true }, { key: 'contactName', label: 'Đầu mối liên hệ' },
  { key: 'planCount', label: 'Số đợt hợp tác', align: 'center' }, ...(isManager.value ? [{ key: 'actions', label: 'Thao tác', align: 'center' } as const] : []),
]);
/** undefined: closed. null: a new school. */
const editing = ref<HostSchoolRow | null>();
</script>

<template>
  <ListToolbar :search="list.search.value" export-path="/host-schools/export" :export-query="list.params.value" :selection="picked" :total="data?.meta.total" @search="list.set({ search: $event })" @clear="list.clear()">
    <template v-if="isManager" #actions><BaseButton icon="add" @click="editing = null">{{ t('Thêm cơ sở') }}</BaseButton></template>
  </ListToolbar>
  <DataTable panel :columns="columns" :data="data" :error="error" :row-key="(row) => row.id" empty="Không có cơ sở nào phù hợp." selectable :is-selected="picked.has" @toggle="picked.toggle" @toggle-page="picked.togglePage" @page="list.setPage" @page-size="list.setPageSize" @sort="list.setSort" :sort="list.sort.value" :dir="list.dir.value">
    <template #code="{ row }"><RouterLink :to="{ name: 'schools-detail', params: { id: row.id } }" class="link">{{ row.code }}</RouterLink></template>
    <template #name="{ row }">
      <b>{{ row.name }}</b><span v-if="!row.isActive" class="text-muted"> ({{ t('ngừng hợp tác') }})</span><br /><span class="text-muted">{{ row.address }}</span>
    </template>
    <template #contactName="{ row }">{{ row.contactName ?? '—' }}<br /><span class="text-muted">{{ row.contactPhone }}</span></template>
    <template #actions="{ row }">
      <RowActions :actions="[
        { label: t('Sửa'), icon: 'edit', run: () => (editing = row) },
      ]" />
    </template>
  </DataTable>
  <SchoolForm v-if="editing !== undefined" :school="editing" @close="editing = undefined" />
</template>
