<script setup lang="ts">
import { computed } from 'vue';
import type { HomeworkStatRow, HomeworkStats } from '@/api/types';
import BasePanel from '@/components/BasePanel.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import LoadState from '@/components/LoadState.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { useListQuery } from '@/composables/useListQuery';
import { t } from '@/lib/i18n';
import { optionsOf, statusLabel } from '@/lib/labels';
import { sumOf } from '@/lib/stats';

/** Who handed in all homework over an academic year, in the lecturer's own groups. */
const list = useListQuery(['academicYearId', 'state']);
const { data, error } = useApiQuery<HomeworkStats>('/reports/homework', list.params);
const figures = computed(() => {
  const counts = data.value!.counts;
  return [{ label: t('Sinh viên phụ trách'), value: sumOf(counts) }, ...(['COMPLETE', 'MISSING', 'PENDING'] as const).map((state) => ({ label: statusLabel('homeworkState', state), value: counts[state] ?? 0 }))];
});
const columns: Column[] = [
  { key: 'studentCode', label: 'Mã SV', nowrap: true, sort: true }, { key: 'fullName', label: 'Họ và tên', sort: true }, { key: 'given', label: 'Được giao', align: 'center' },
  { key: 'handedIn', label: 'Đã nộp', align: 'center', sort: true }, { key: 'late', label: 'Nộp trễ', align: 'center', sort: true }, { key: 'missing', label: 'Còn thiếu', align: 'center', sort: true }, { key: 'state', label: 'Tình trạng' },
];
</script>

<template>
  <ListToolbar :search="list.search.value" :filtering="list.filtering.value" placeholder="Tra cứu theo mã SV, họ tên, nhóm..." @search="list.set({ search: $event })" @clear="list.clear()">
    <select v-if="data && data.years.length > 1" class="input w-auto!" :aria-label="t('Năm học')" :value="data.academicYearId" @change="list.set({ academicYearId: ($event.target as HTMLSelectElement).value })">
      <option v-for="year in data.years" :key="year.id" :value="year.id">{{ year.name }}</option>
    </select>
    <FilterSelect label="Tất cả tình trạng" :options="optionsOf('homeworkState')" :model-value="list.filters.value.state" @update:model-value="list.set({ state: $event })" />
  </ListToolbar>
  <LoadState v-if="!data" :error="error" />
  <BasePanel v-else :title="t('Nộp bài tập năm học {year}', { year: data.years.find((year) => year.id === data!.academicYearId)?.name ?? '' })" :description="t('Tính mọi bài đã giao cho các nhóm bạn phụ trách trong năm. Chỉ giảng viên thấy bảng này.')">
    <dl class="mb-5 grid grid-cols-2 gap-3 tablet:grid-cols-4">
      <div v-for="figure in figures" :key="figure.label" class="rounded-xl border border-line bg-head px-3 py-2.5">
        <dt class="text-sm leading-normal text-muted">{{ figure.label }}</dt><dd class="text-2xl leading-tight font-extrabold tabular-nums">{{ figure.value }}</dd>
      </div>
    </dl>
    <DataTable
      :columns="columns" :data="data" :error="error" :row-key="(row: HomeworkStatRow) => row.id" :min-width="820" empty="Không có sinh viên nào phù hợp."
      :sort="list.sort.value" :dir="list.dir.value" @sort="list.setSort" @page="list.setPage" @page-size="list.setPageSize"
    >
      <template #fullName="{ row }"><b>{{ row.fullName }}</b><br /><span class="text-muted">{{ row.groupNames }}</span></template>
      <template #handedIn="{ row }"><b>{{ row.handedIn }}</b></template>
      <template #state="{ row }">
        <StatusPill kind="homeworkState" :value="row.state" />
        <span v-if="row.missingTitles.length" class="mt-1.5 block max-w-[40ch] text-sm text-muted">{{ row.missingTitles.join(', ') }}</span>
      </template>
    </DataTable>
  </BasePanel>
</template>
