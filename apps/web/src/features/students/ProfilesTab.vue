<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Items, Paged, StudentClass, StudentRow } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import RowActions from '@/components/RowActions.vue';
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
const isManager = computed(() => session.acts('MANAGER', 'SUPER_ADMIN'));
const list = useListQuery(['classId']);
const picked = useSelection(() => `${session.role}|${list.search.value}|${list.sort.value}|${list.dir.value}|${JSON.stringify(list.filters.value)}`);
const { data, error } = useApiQuery<Paged<StudentRow>>('/students', list.params);
const { data: classes } = useApiQuery<Items<StudentClass>>('/classes');

const columns = computed<Column[]>(() => [
  { key: 'studentCode', label: 'Mã SV', nowrap: true }, { key: 'fullName', label: 'Họ và tên' }, { key: 'className', label: 'Ngành/lớp' }, { key: 'cohort', label: 'Khóa học', nowrap: true },
  { key: 'dateOfBirth', label: 'Ngày sinh', nowrap: true }, { key: 'gender', label: 'Giới tính' }, { key: 'email', label: 'Liên hệ' }, { key: 'accountStatus', label: 'Tài khoản' },
  ...(isManager.value ? [{ key: 'actions', label: 'Thao tác', align: 'center' } as const] : []),
]);
/** undefined: closed. null: a new profile. */
const editing = ref<StudentRow | null>();
</script>

<template>
  <p class="mb-3 px-1 text-base leading-relaxed text-muted">{{ t('Một hồ sơ dùng cho mọi đợt kiến tập. Khi chọn lớp, mã sinh viên được cấp ngay; mật khẩu tạm hiện dưới mẫu sau khi lưu.') }}</p>
  <ListToolbar :search="list.search.value" :filtering="list.filtering.value" export-path="/students/export" :export-query="list.params.value" :selection="picked" :total="data?.meta.total" @search="list.set({ search: $event })" @clear="list.clear()">
    <FilterSelect
      label="Tất cả các lớp"
      :options="(classes?.data ?? []).map((c) => ({ value: c.id, label: c.name }))"
      :model-value="list.filters.value.classId"
      @update:model-value="list.set({ classId: $event })"
    />
    <template v-if="isManager" #actions><BaseButton icon="add" @click="editing = null">{{ t('Thêm hồ sơ') }}</BaseButton></template>
  </ListToolbar>
  <DataTable panel :columns="columns" :data="data" :error="error" :row-key="(row) => row.id" :min-width="820" empty="Không có hồ sơ nào phù hợp." selectable :is-selected="picked.has" @toggle="picked.toggle" @toggle-page="picked.togglePage" @page="list.setPage" @page-size="list.setPageSize" @sort="list.setSort" :sort="list.sort.value" :dir="list.dir.value">
    <template #fullName="{ row }"><b>{{ row.fullName }}</b></template>
    <template #dateOfBirth="{ row }">{{ formatDate(row.dateOfBirth) }}</template>
    <template #gender="{ row }">{{ genderLabel(row.gender) }}</template>
    <template #email="{ row }">{{ row.email ?? '—' }}<br />{{ row.phone ?? '—' }}</template>
    <template #accountStatus="{ row }"><StatusPill kind="user" :value="row.accountStatus" /></template>
    <template #actions="{ row }">
      <RowActions :actions="[
        { label: t('Sửa'), icon: 'edit', run: () => (editing = row) },
      ]" />
    </template>
  </DataTable>
  <StudentForm v-if="editing !== undefined" :student="editing" :classes="classes?.data ?? []" @close="editing = undefined" />
</template>
