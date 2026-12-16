<script setup lang="ts">
import { computed } from 'vue';
import type { AcademicYear, CompareBy, CompareReport, CompareRow, Items, Major } from '@/api/types';
import BasePanel from '@/components/BasePanel.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import ExportButton from '@/components/ExportButton.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import LoadState from '@/components/LoadState.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { useListQuery } from '@/composables/useListQuery';
import { formatPercent, formatScore } from '@/lib/format';
import { t, type Label } from '@/lib/i18n';
import { semesterOptions } from '@/lib/labels';
import { pageNamed } from '@/router/navigation';
import GradeChart from './GradeChart.vue';

const names: Record<CompareBy, Label> = { cohort: 'Khóa học', major: 'Ngành', faculty: 'Khoa', school: 'Cơ sở tiếp nhận', plan: 'Đợt kiến tập' };
const list = useListQuery(['by', 'academicYearId', 'semester', 'majorId']);
const by = computed<CompareBy>(() => (list.filters.value.by in names ? (list.filters.value.by as CompareBy) : 'cohort'));
const query = computed(() => ({ ...list.filters.value, by: by.value }));
const { data, error } = useApiQuery<CompareReport>('/reports/compare', query);
const { data: years } = useApiQuery<Items<AcademicYear>>('/academic-years');
const { data: majors } = useApiQuery<Items<Major>>('/majors');

const columns = computed<Column[]>(() => [
  { key: 'name', label: names[by.value] }, { key: 'students', label: 'Sinh viên', align: 'right' }, { key: 'evidence', label: 'Minh chứng đã xác nhận' },
  { key: 'graded', label: 'Đã có kết quả', align: 'right' }, { key: 'completed', label: 'Tỷ lệ hoàn thành', align: 'right' }, { key: 'averageScore', label: 'Điểm trung bình', align: 'right' },
  { key: 'grades', label: 'Xếp loại' },
]);
const gradesOf = (row: CompareRow) => row.grades.filter((grade) => grade.count).map((grade) => `${grade.label}: ${grade.count}`).join(' · ') || '—';
const figures = computed(() => {
  const { plans, schools, total } = data.value!;
  return [
    ['Đợt kiến tập', plans], ['Sinh viên tham gia', total.students], ['Cơ sở tiếp nhận', schools], ['Đã có kết quả', total.graded],
    ['Tỷ lệ hoàn thành', formatPercent(total.completed, total.graded)], ['Điểm trung bình', formatScore(total.averageScore)],
  ] as const;
});
</script>

<template>
  <BasePanel :title="t('Tổng quan toàn trường')" :description="t(pageNamed('compare').description)">
    <div class="toolbar mb-5 flex flex-wrap items-center gap-2.5 [&_select]:w-auto [&_select]:max-w-full">
      <FilterSelect label="Tất cả năm học" :options="(years?.data ?? []).map((y) => ({ value: y.id, label: y.name }))" :model-value="list.filters.value.academicYearId" @update:model-value="list.set({ academicYearId: $event })" />
      <FilterSelect label="Tất cả học kỳ" :options="semesterOptions()" :model-value="list.filters.value.semester" @update:model-value="list.set({ semester: $event })" />
      <FilterSelect label="Tất cả ngành" :options="(majors?.data ?? []).map((m) => ({ value: m.id, label: m.name }))" :model-value="list.filters.value.majorId" @update:model-value="list.set({ majorId: $event })" />
    </div>
    <LoadState v-if="!data" :error="error" />
    <dl v-else class="grid grid-cols-2 gap-x-3 gap-y-5 tablet:grid-cols-3 desktop:grid-cols-6">
      <div v-for="[label, value] in figures" :key="label">
        <dt class="text-sm leading-normal text-muted">{{ t(label) }}</dt>
        <dd class="mt-1 text-[26px] leading-tight font-bold tabular-nums">{{ value }}</dd>
      </div>
    </dl>
    <p class="mt-4 text-sm leading-relaxed text-muted">{{ t('Gồm các đợt đã công bố hoặc đã kết thúc. Điểm, xếp loại và tỷ lệ hoàn thành chỉ tính trên kết quả đã công bố.') }}</p>
  </BasePanel>
  <BasePanel :title="t('So sánh kết quả')">
    <template #actions>
      <label class="flex items-center gap-2 text-sm">
        <span class="whitespace-nowrap">{{ t('So sánh theo') }}</span>
        <select class="input input-sm w-auto" :value="by" @change="list.set({ by: ($event.target as HTMLSelectElement).value })">
          <option v-for="(label, value) in names" :key="value" :value="value">{{ t(label) }}</option>
        </select>
      </label>
      <ExportButton path="/reports/compare/export" :query="query" />
    </template>
    <DataTable :columns="columns" :data="data" :error="error" :row-key="(row) => row.id" :min-width="900" empty="Chưa có dữ liệu để thống kê.">
      <template #name="{ row }"><b>{{ row.name }}</b></template>
      <template #evidence="{ row }"><b>{{ formatPercent(row.evidenceDone, row.evidenceTotal) }}</b> <span class="text-muted">({{ row.evidenceDone }}/{{ row.evidenceTotal }})</span></template>
      <template #completed="{ row }"><b>{{ formatPercent(row.completed, row.graded) }}</b><span v-if="row.graded" class="text-muted"> ({{ row.completed }}/{{ row.graded }})</span></template>
      <template #averageScore="{ row }"><b>{{ formatScore(row.averageScore) }}</b></template>
      <template #grades="{ row }">{{ gradesOf(row) }}</template>
    </DataTable>
  </BasePanel>
  <BasePanel v-if="data" :title="t('Phân bố xếp loại')"><GradeChart :grades="data.total.grades" /></BasePanel>
</template>
