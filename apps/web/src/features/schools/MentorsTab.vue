<script setup lang="ts">
import { computed, ref } from 'vue';
import { EVERYTHING } from '@/api/client';
import type { HostSchoolRow, MentorRow, Paged } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import RowActions from '@/components/RowActions.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { useListQuery } from '@/composables/useListQuery';
import { useSelection } from '@/composables/useSelection';
import { useSessionStore } from '@/stores/session';
import { t } from '@/lib/i18n';
import MentorForm from './MentorForm.vue';

const session = useSessionStore();
const isManager = computed(() => session.acts('MANAGER', 'SUPER_ADMIN'));
const list = useListQuery(['hostSchoolId']);
const picked = useSelection(() => `${session.role}|${list.search.value}|${list.sort.value}|${list.dir.value}|${JSON.stringify(list.filters.value)}`);
const { data, error } = useApiQuery<Paged<MentorRow>>('/mentors', list.params);
const { data: schools } = useApiQuery<Paged<HostSchoolRow>>('/host-schools', { pageSize: EVERYTHING });
const columns = computed<Column[]>(() => [
  { key: 'fullName', label: 'Họ và tên', sort: true }, { key: 'hostSchoolName', label: 'Cơ sở', sort: true }, { key: 'phone', label: 'Liên hệ' }, { key: 'accountStatus', label: 'Tài khoản' },
  ...(isManager.value ? [{ key: 'actions', label: 'Thao tác', align: 'center' } as const] : []),
]);
/** undefined: closed. null: a new mentor. */
const editing = ref<MentorRow | null>();
</script>

<template>
  <p class="mb-3 px-1 text-base leading-relaxed text-muted">{{ t('Người được phân công hướng dẫn sinh viên tại trường. Khi chọn cơ sở, tên đăng nhập được cấp ngay; mật khẩu tạm hiện dưới mẫu sau khi lưu.') }}</p>
  <ListToolbar :search="list.search.value" :filtering="list.filtering.value" export-path="/mentors/export" :export-query="list.params.value" :selection="picked" :total="data?.meta.total" @search="list.set({ search: $event })" @clear="list.clear()">
    <FilterSelect
      label="Tất cả cơ sở"
      :options="(schools?.data ?? []).map((s) => ({ value: s.id, label: s.name }))"
      :model-value="list.filters.value.hostSchoolId"
      @update:model-value="list.set({ hostSchoolId: $event })"
    />
    <template v-if="isManager" #actions><BaseButton icon="add" @click="editing = null">{{ t('Thêm hồ sơ') }}</BaseButton></template>
  </ListToolbar>
  <DataTable panel :columns="columns" :data="data" :error="error" :row-key="(row) => row.id" empty="Chưa có giáo viên cơ sở nào." selectable :is-selected="picked.has" @toggle="picked.toggle" @toggle-page="picked.togglePage" @page="list.setPage" @page-size="list.setPageSize" @sort="list.setSort" :sort="list.sort.value" :dir="list.dir.value">
    <template #fullName="{ row }"><b>{{ row.fullName }}</b><br /><span class="text-muted">{{ row.position }}</span></template>
    <template #phone="{ row }">{{ row.phone ?? '—' }}<br /><span class="text-muted">{{ row.email }}</span></template>
    <template #accountStatus="{ row }"><StatusPill kind="user" :value="row.accountStatus" /></template>
    <template #actions="{ row }">
      <RowActions :actions="[
        { label: t('Sửa'), icon: 'edit', run: () => (editing = row) },
      ]" />
    </template>
  </DataTable>
  <MentorForm v-if="editing !== undefined" :mentor="editing" :schools="schools?.data ?? []" @close="editing = undefined" />
</template>
