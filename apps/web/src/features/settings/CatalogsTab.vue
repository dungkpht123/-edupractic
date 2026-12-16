<script setup lang="ts">
import { ref } from 'vue';
import type { AcademicYear, Items, Major, StudentClass } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import ExportButton from '@/components/ExportButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { formatDateRange } from '@/lib/format';
import { t } from '@/lib/i18n';
import CatalogForm, { type CatalogEntry } from './CatalogForm.vue';

const { data: years, error: yearsError } = useApiQuery<Items<AcademicYear>>('/academic-years');
const { data: majors, error: majorsError } = useApiQuery<Items<Major>>('/majors');
const { data: classes, error: classesError } = useApiQuery<Items<StudentClass>>('/classes');

const actions: Column = { key: 'actions', label: 'Thao tác', align: 'right' };
const yearColumns: Column[] = [{ key: 'name', label: 'Năm học' }, { key: 'time', label: 'Thời gian' }, actions];
const majorColumns: Column[] = [{ key: 'code', label: 'Mã ngành' }, { key: 'name', label: 'Tên ngành' }, { key: 'faculty', label: 'Khoa' }, { key: 'isActive', label: 'Trạng thái' }, actions];
const classColumns: Column[] = [{ key: 'code', label: 'Mã lớp' }, { key: 'name', label: 'Tên lớp' }, { key: 'majorName', label: 'Ngành' }, { key: 'cohort', label: 'Khóa học' }, { key: 'isActive', label: 'Trạng thái' }, actions];

const editing = ref<CatalogEntry>();
</script>

<template>
  <BasePanel :title="t('Năm học')">
    <template #actions><ExportButton path="/academic-years/export" /><BaseButton variant="light" @click="editing = { kind: 'year' }">{{ t('Thêm năm học') }}</BaseButton></template>
    <DataTable :columns="yearColumns" :data="years" :error="yearsError" :row-key="(row) => row.id" :min-width="420">
      <template #name="{ row }"><b>{{ row.name }}</b></template>
      <template #time="{ row }">{{ formatDateRange(row.startDate, row.endDate) }}</template>
      <template #actions="{ row }"><BaseButton size="sm" variant="light" @click="editing = { kind: 'year', row }">{{ t('Sửa') }}</BaseButton></template>
    </DataTable>
  </BasePanel>
  <BasePanel :title="t('Ngành đào tạo')">
    <template #actions><ExportButton path="/majors/export" /><BaseButton variant="light" @click="editing = { kind: 'major' }">{{ t('Thêm ngành') }}</BaseButton></template>
    <DataTable :columns="majorColumns" :data="majors" :error="majorsError" :row-key="(row) => row.id" :min-width="520">
      <template #name="{ row }"><b>{{ row.name }}</b></template>
      <template #isActive="{ row }">{{ row.isActive ? t('Đang dùng') : t('Ngừng dùng') }}</template>
      <template #actions="{ row }"><BaseButton size="sm" variant="light" @click="editing = { kind: 'major', row }">{{ t('Sửa') }}</BaseButton></template>
    </DataTable>
  </BasePanel>
  <BasePanel :title="t('Lớp sinh viên')">
    <template #actions><ExportButton path="/classes/export" /><BaseButton variant="light" @click="editing = { kind: 'class' }">{{ t('Thêm lớp') }}</BaseButton></template>
    <DataTable :columns="classColumns" :data="classes" :error="classesError" :row-key="(row) => row.id" :min-width="560">
      <template #name="{ row }"><b>{{ row.name }}</b></template>
      <template #isActive="{ row }">{{ row.isActive ? t('Đang dùng') : t('Ngừng dùng') }}</template>
      <template #actions="{ row }"><BaseButton size="sm" variant="light" @click="editing = { kind: 'class', row }">{{ t('Sửa') }}</BaseButton></template>
    </DataTable>
  </BasePanel>
  <CatalogForm v-if="editing" :entry="editing" :majors="majors?.data ?? []" @close="editing = undefined" />
</template>
