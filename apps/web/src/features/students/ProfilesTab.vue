<script setup lang="ts">
import { Plus } from '@lucide/vue';
import { computed, ref } from 'vue';
import type { Items, Paged, StudentClass, StudentRow } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import ExportButton from '@/components/ExportButton.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { useListQuery } from '@/composables/useListQuery';
import { useSelection } from '@/composables/useSelection';
import { formatDate } from '@/lib/format';
import { genderLabel } from '@/lib/labels';
import { useSessionStore } from '@/stores/session';
import { t } from '@/lib/i18n';
import StudentForm from './StudentForm.vue';

const session = useSessionStore();
const isManager = computed(() => session.acts('MANAGER'));
const list = useListQuery(['classId']);
const picked = useSelection(() => `${session.role}|${list.search.value}|${list.sort.value}|${list.dir.value}|${JSON.stringify(list.filters.value)}`);
const { data, error } = useApiQuery<Paged<StudentRow>>('/students', list.params);
const { data: classes } = useApiQuery<Items<StudentClass>>('/classes');

const columns = computed<Column[]>(() => [
  { key: 'studentCode', label: 'Mã SV', nowrap: true }, { key: 'fullName', label: 'Họ và tên' }, { key: 'className', label: 'Ngành/lớp' }, { key: 'cohort', label: 'Khóa học', nowrap: true },
  { key: 'dateOfBirth', label: 'Ngày sinh', nowrap: true }, { key: 'gender', label: 'Giới tính' }, { key: 'email', label: 'Liên hệ' }, { key: 'accountStatus', label: 'Tài khoản' },
  ...(isManager.value ? [{ key: 'actions', label: 'Thao tác', align: 'right' } as const] : []),
]);
/** undefined: closed. null: a new profile. */
const editing = ref<StudentRow | null>();
</script>

<template>
  <BasePanel :title="t('Tất cả hồ sơ sinh viên')" :description="t('Một hồ sơ dùng cho mọi đợt kiến tập. Kích hoạt tài khoản đăng nhập ở mục Tài khoản & phân quyền.')">
    <template v-if="isManager" #actions><BaseButton @click="editing = null"><Plus :size="15" /> {{ t('Thêm hồ sơ') }}</BaseButton></template>
    <ListToolbar :search="list.search.value" @search="list.set({ search: $event })" @clear="list.clear()">
      <FilterSelect
        label="Tất cả các lớp"
        :options="(classes?.data ?? []).map((c) => ({ value: c.id, label: c.name }))"
        :model-value="list.filters.value.classId"
        @update:model-value="list.set({ classId: $event })"
      />
      <ExportButton path="/students/export" :query="list.params.value" :selection="picked" :total="data?.meta.total" />
    </ListToolbar>
    <DataTable :columns="columns" :data="data" :error="error" :row-key="(row) => row.id" :min-width="820" empty="Không có hồ sơ nào phù hợp." selectable :is-selected="picked.has" @toggle="picked.toggle" @toggle-page="picked.togglePage" @page="list.setPage" @page-size="list.setPageSize" @sort="list.setSort" :sort="list.sort.value" :dir="list.dir.value">
      <template #fullName="{ row }"><b>{{ row.fullName }}</b></template>
      <template #dateOfBirth="{ row }">{{ formatDate(row.dateOfBirth) }}</template>
      <template #gender="{ row }">{{ genderLabel(row.gender) }}</template>
      <template #email="{ row }">{{ row.email ?? '—' }}<br />{{ row.phone ?? '—' }}</template>
      <template #accountStatus="{ row }"><StatusPill kind="user" :value="row.accountStatus" /></template>
      <template #actions="{ row }"><BaseButton size="sm" variant="light" @click="editing = row">{{ t('Sửa') }}</BaseButton></template>
    </DataTable>
  </BasePanel>
  <StudentForm v-if="editing !== undefined" :student="editing" :classes="classes?.data ?? []" @close="editing = undefined" />
</template>
