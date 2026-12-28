<script setup lang="ts">
import { computed, ref } from 'vue';
import type { AcademicYear, Items, Major, StudentClass } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import ExportButton from '@/components/ExportButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import RowActions from '@/components/RowActions.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { formatDateRange } from '@/lib/format';
import { t } from '@/lib/i18n';
import CatalogForm, { type CatalogEntry } from './CatalogForm.vue';

const { data: years, error: yearsError } = useApiQuery<Items<AcademicYear>>('/academic-years');
const { data: majors, error: majorsError } = useApiQuery<Items<Major>>('/majors');
const { data: classes, error: classesError } = useApiQuery<Items<StudentClass>>('/classes');

const actions: Column = { key: 'actions', label: 'Thao tác', align: 'center' };
const yearColumns: Column[] = [{ key: 'name', label: 'Năm học' }, { key: 'time', label: 'Thời gian' }, actions];
const status: Column = { key: 'isActive', label: 'Trạng thái', align: 'center', nowrap: true };
// The faculty is optional, so its column appears once a major has one.
const majorColumns = computed<Column[]>(() => [
  { key: 'code', label: 'Mã ngành', nowrap: true }, { key: 'name', label: 'Tên ngành' },
  ...(majors.value?.data.some((major) => major.faculty) ? [{ key: 'faculty', label: 'Khoa' } as const] : []),
  { key: 'classCount', label: 'Số lớp', align: 'center', nowrap: true }, status, actions,
]);
const classCount = (majorId: string) => classes.value?.data.filter((item) => item.majorId === majorId).length ?? '—';
const classColumns: Column[] = [{ key: 'code', label: 'Mã lớp' }, { key: 'name', label: 'Tên lớp' }, { key: 'majorName', label: 'Ngành' }, { key: 'cohort', label: 'Khóa học' }, status, actions];

const editing = ref<CatalogEntry>();
</script>

<template>
  <BasePanel :title="t('Năm học')">
    <template #actions><ExportButton path="/academic-years/export" /><BaseButton icon="add" @click="editing = { kind: 'year' }">{{ t('Thêm năm học') }}</BaseButton></template>
    <DataTable :columns="yearColumns" :data="years" :error="yearsError" :row-key="(row) => row.id" :min-width="420">
      <template #name="{ row }"><b>{{ row.name }}</b></template>
      <template #time="{ row }">{{ formatDateRange(row.startDate, row.endDate) }}</template>
      <template #actions="{ row }">
        <RowActions :actions="[
          { label: t('Sửa'), icon: 'edit', run: () => (editing = { kind: 'year', row }) },
        ]" />
      </template>
    </DataTable>
  </BasePanel>
  <BasePanel :title="t('Ngành đào tạo')">
    <template #actions><ExportButton path="/majors/export" /><BaseButton icon="add" @click="editing = { kind: 'major' }">{{ t('Thêm ngành') }}</BaseButton></template>
    <DataTable :columns="majorColumns" :data="majors" :error="majorsError" :row-key="(row) => row.id" :min-width="520">
      <template #name="{ row }"><b>{{ row.name }}</b></template>
      <template #faculty="{ row }">{{ row.faculty || '—' }}</template>
      <template #classCount="{ row }">{{ classCount(row.id) }}</template>
      <template #isActive="{ row }"><StatusPill kind="major" :value="row.isActive ? 'ACTIVE' : 'INACTIVE'" /></template>
      <template #actions="{ row }">
        <RowActions :actions="[
          { label: t('Sửa'), icon: 'edit', run: () => (editing = { kind: 'major', row }) },
        ]" />
      </template>
    </DataTable>
  </BasePanel>
  <BasePanel :title="t('Lớp sinh viên')">
    <template #actions><ExportButton path="/classes/export" /><BaseButton icon="add" @click="editing = { kind: 'class' }">{{ t('Thêm lớp') }}</BaseButton></template>
    <DataTable :columns="classColumns" :data="classes" :error="classesError" :row-key="(row) => row.id" :min-width="560">
      <template #name="{ row }"><b>{{ row.name }}</b></template>
      <template #isActive="{ row }"><StatusPill kind="class" :value="row.isActive ? 'ACTIVE' : 'INACTIVE'" /></template>
      <template #actions="{ row }">
        <RowActions :actions="[
          { label: t('Sửa'), icon: 'edit', run: () => (editing = { kind: 'class', row }) },
        ]" />
      </template>
    </DataTable>
  </BasePanel>
  <CatalogForm v-if="editing" :entry="editing" :majors="majors?.data ?? []" @close="editing = undefined" />
</template>
