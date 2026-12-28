<script setup lang="ts">
import { computed, ref } from 'vue';
import type { LecturerRow, Paged } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import RowActions from '@/components/RowActions.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { useListQuery } from '@/composables/useListQuery';
import { useSelection } from '@/composables/useSelection';
import { useSessionStore } from '@/stores/session';
import { t } from '@/lib/i18n';
import LecturerForm from './LecturerForm.vue';

const session = useSessionStore();
const isManager = computed(() => session.acts('MANAGER', 'SUPER_ADMIN'));
const { planId } = useCurrentPlan();
const list = useListQuery();
const picked = useSelection(() => `${planId.value ?? ''}|${session.role}|${list.search.value}|${list.sort.value}|${list.dir.value}`);
const { data, error } = useApiQuery<Paged<LecturerRow>>('/lecturers', () => ({ ...list.params.value, planId: planId.value }));
const columns = computed<Column[]>(() => [
  { key: 'lecturerCode', label: 'Mã GV', nowrap: true, sort: true }, { key: 'displayName', label: 'Họ và tên', sort: true }, { key: 'email', label: 'Liên hệ' },
  { key: 'groupCount', label: 'Số nhóm trong đợt', align: 'center' }, { key: 'accountStatus', label: 'Tài khoản' },
  ...(isManager.value ? [{ key: 'actions', label: 'Thao tác', align: 'center' } as const] : []),
]);
/** undefined: closed. null: a new lecturer. */
const editing = ref<LecturerRow | null>();
</script>

<template>
  <p class="mb-3 px-1 text-base leading-relaxed text-muted">{{ t('Hồ sơ giảng viên dùng để phân công. Khi thêm hồ sơ, mã được cấp ngay; mật khẩu tạm hiện dưới mẫu sau khi lưu.') }}</p>
  <ListToolbar :search="list.search.value" export-path="/lecturers/export" :export-query="{ ...list.params.value, planId }" :selection="picked" :total="data?.meta.total" @search="list.set({ search: $event })" @clear="list.clear()">
    <template v-if="isManager" #actions><BaseButton icon="add" @click="editing = null">{{ t('Thêm hồ sơ') }}</BaseButton></template>
  </ListToolbar>
  <DataTable panel :columns="columns" :data="data" :error="error" :row-key="(row) => row.id" empty="Không có giảng viên nào phù hợp." selectable :is-selected="picked.has" @toggle="picked.toggle" @toggle-page="picked.togglePage" @page="list.setPage" @page-size="list.setPageSize" @sort="list.setSort" :sort="list.sort.value" :dir="list.dir.value">
    <template #displayName="{ row }"><b>{{ row.displayName }}</b></template>
    <template #email="{ row }">{{ row.email ?? '—' }}<br /><span class="text-muted">{{ row.phone }}</span></template>
    <template #accountStatus="{ row }"><StatusPill kind="user" :value="row.accountStatus" /></template>
    <template #actions="{ row }">
      <RowActions :actions="[
        { label: t('Sửa'), icon: 'edit', run: () => (editing = row) },
      ]" />
    </template>
  </DataTable>
  <LecturerForm v-if="editing !== undefined" :lecturer="editing" @close="editing = undefined" />
</template>
