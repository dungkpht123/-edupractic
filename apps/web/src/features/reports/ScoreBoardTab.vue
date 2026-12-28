<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import type { AcademicYear, CohortScores, Items, Major, ScoreBoard, ScoreRow } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import LetterGrade from '@/components/LetterGrade.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import LoadState from '@/components/LoadState.vue';
import NoticeBox from '@/components/NoticeBox.vue';
import RowActions from '@/components/RowActions.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { useListQuery } from '@/composables/useListQuery';
import { formatScore } from '@/lib/format';
import { t } from '@/lib/i18n';
import { semesterOptions } from '@/lib/labels';
import GradeChart from './GradeChart.vue';

const list = useListQuery(['cohort', 'academicYearId', 'semester', 'majorId', 'letter']);
const { data, error } = useApiQuery<ScoreBoard>('/reports/scores', list.params);
const { data: years } = useApiQuery<Items<AcademicYear>>('/academic-years');
const { data: majors } = useApiQuery<Items<Major>>('/majors');

const nameOf = (cohort: string) => (cohort === 'NONE' ? t('Chưa ghi khóa') : cohort);
const chosen = computed(() => list.filters.value.cohort);
const cohortOptions = computed(() => (data.value?.cohorts ?? []).map((row) => ({ value: row.cohort, label: nameOf(row.cohort) })));
const letterOptions = computed(() => [...(data.value?.scale ?? []).map(({ label }) => ({ value: label, label })), { value: 'NONE', label: t('Chưa có điểm') }]);
const figures = computed(() => {
  const { students, graded, averageScore, averagePoint } = data.value!.summary;
  return [['Sinh viên tham gia', students], ['Đã có kết quả', graded], ['Điểm trung bình', formatScore(averageScore)], ['Trung bình thang 4', formatScore(averagePoint)]] as const;
});

const cohortColumns = computed<Column[]>(() => [
  { key: 'cohort', label: 'Khóa học', nowrap: true }, { key: 'students', label: 'Sinh viên', align: 'center' }, { key: 'graded', label: 'Đã có kết quả', align: 'center' },
  { key: 'averageScore', label: 'Điểm trung bình', align: 'center' }, { key: 'averagePoint', label: 'Trung bình thang 4', align: 'center' }, { key: 'letters', label: 'Điểm chữ' }, { key: 'actions', label: 'Thao tác', align: 'center' },
]);
const columns: Column[] = [
  { key: 'studentCode', label: 'Mã SV', nowrap: true, sort: true }, { key: 'fullName', label: 'Họ và tên', sort: true }, { key: 'cohort', label: 'Khóa học' }, { key: 'planCode', label: 'Đợt kiến tập' },
  { key: 'lecturerScore', label: 'Điểm giảng viên', align: 'center' }, { key: 'mentorScore', label: 'Điểm cơ sở', align: 'center' }, { key: 'finalScore', label: 'Tổng kết', align: 'center', sort: true },
  { key: 'letter', label: 'Điểm chữ', align: 'center' }, { key: 'point', label: 'Thang 4', align: 'center', sort: true }, { key: 'gradeLabel', label: 'Xếp loại', align: 'center', nowrap: true },
];
</script>

<template>
  <ListToolbar
    :search="list.search.value" :filtering="list.filtering.value" placeholder="Tra cứu theo mã SV, họ tên, lớp..."
    export-path="/reports/scores/export" :export-query="list.params.value" :total="data?.meta.total"
    @search="list.set({ search: $event })" @clear="list.clear()"
  >
    <FilterSelect label="Tất cả khóa" :options="cohortOptions" :model-value="chosen" @update:model-value="list.set({ cohort: $event })" />
    <FilterSelect label="Tất cả năm học" :options="(years?.data ?? []).map((y) => ({ value: y.id, label: y.name }))" :model-value="list.filters.value.academicYearId" @update:model-value="list.set({ academicYearId: $event })" />
    <FilterSelect label="Tất cả học kỳ" :options="semesterOptions()" :model-value="list.filters.value.semester" @update:model-value="list.set({ semester: $event })" />
    <FilterSelect label="Tất cả ngành" :options="(majors?.data ?? []).map((m) => ({ value: m.id, label: m.name }))" :model-value="list.filters.value.majorId" @update:model-value="list.set({ majorId: $event })" />
    <FilterSelect label="Tất cả điểm chữ" :options="letterOptions" :model-value="list.filters.value.letter" @update:model-value="list.set({ letter: $event })" />
  </ListToolbar>
  <LoadState v-if="!data" :error="error" />
  <template v-else>
    <BasePanel :title="chosen ? t('Thống kê khóa {cohort}', { cohort: nameOf(chosen) }) : t('Thống kê mọi khóa')" :description="t('Chỉ tính kết quả đã công bố.')">
      <template v-if="chosen" #actions><BaseButton icon="showAll" variant="light" @click="list.set({ cohort: '' })">{{ t('Xem mọi khóa') }}</BaseButton></template>
      <div class="grid gap-x-10 gap-y-6 desktop:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div>
          <dl class="grid grid-cols-2 gap-3 tablet:grid-cols-4 desktop:grid-cols-2">
            <div v-for="[label, value] in figures" :key="label">
              <dt class="text-sm leading-normal text-muted">{{ t(label) }}</dt>
              <dd class="mt-1 text-[26px] leading-tight font-bold tabular-nums">{{ value }}</dd>
            </div>
          </dl>
          <table class="table-lines mt-5 text-center text-sm tabular-nums">
            <caption class="mb-1.5 text-left text-muted">{{ t('Bảng quy đổi điểm') }}</caption>
            <thead><tr><th class="py-1.5">{{ t('Điểm chữ') }}</th><th>{{ t('Thang 10') }}</th><th>{{ t('Thang 4') }}</th></tr></thead>
            <tbody>
              <tr v-for="(level, index) in data.scale" :key="level.label" class="border-b border-row last:border-0">
                <td class="py-1.5"><LetterGrade :letter="level.label" /></td>
                <td>{{ index === data.scale.length - 1 ? `< ${formatScore(data.scale[index - 1]!.minScore)}` : `≥ ${formatScore(level.minScore)}` }}</td>
                <td class="font-bold">{{ formatScore(level.point) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <GradeChart :grades="data.summary.letters" />
      </div>
    </BasePanel>
    <BasePanel v-if="!chosen" :title="t('Thống kê theo khóa')">
      <NoticeBox v-if="data.cohorts.some((row) => row.cohort === 'NONE')">{{ t('Có lớp chưa ghi khóa. Quản trị viên điền khóa của lớp ở Cài đặt, mục Danh mục dùng chung.') }}</NoticeBox>
      <DataTable :columns="cohortColumns" :data="{ data: data.cohorts }" :row-key="(row: CohortScores) => row.cohort" :min-width="920" empty="Chưa có dữ liệu để thống kê.">
        <template #cohort="{ row }"><b>{{ nameOf(row.cohort) }}</b></template>
        <template #averageScore="{ row }"><b>{{ formatScore(row.averageScore) }}</b></template>
        <template #averagePoint="{ row }"><b>{{ formatScore(row.averagePoint) }}</b></template>
        <template #letters="{ row }">
          <span v-if="row.graded" class="flex flex-wrap gap-x-3 gap-y-1.5">
            <span v-for="grade in row.letters.filter((item) => item.count)" :key="grade.label" class="inline-flex items-center gap-1.5"><LetterGrade :letter="grade.label" />{{ grade.count }}</span>
          </span>
          <template v-else>—</template>
        </template>
        <template #actions="{ row }">
          <RowActions :actions="[
            { label: t('Xem bảng điểm'), icon: 'view', run: () => list.set({ cohort: row.cohort }) },
          ]" />
        </template>
      </DataTable>
    </BasePanel>
    <BasePanel :title="chosen ? t('Bảng điểm khóa {cohort}', { cohort: nameOf(chosen) }) : t('Bảng điểm mọi khóa')">
      <DataTable
        :columns="columns" :data="data" :error="error" :row-key="(row: ScoreRow) => row.enrollmentId" :min-width="1040" empty="Không có sinh viên nào phù hợp."
        :sort="list.sort.value" :dir="list.dir.value" @sort="list.setSort" @page="list.setPage" @page-size="list.setPageSize"
      >
        <template #studentCode="{ row }"><RouterLink :to="{ name: 'students-detail', params: { id: row.enrollmentId } }" class="link">{{ row.studentCode }}</RouterLink></template>
        <template #fullName="{ row }"><b>{{ row.fullName }}</b><br /><span class="text-muted">{{ row.className }} · {{ row.majorName }}</span></template>
        <template #lecturerScore="{ row }">{{ formatScore(row.lecturerScore) }}</template>
        <template #mentorScore="{ row }">{{ formatScore(row.mentorScore) }}</template>
        <template #finalScore="{ row }"><b>{{ formatScore(row.finalScore) }}</b></template>
        <template #letter="{ row }"><LetterGrade v-if="row.letter" :letter="row.letter" /><template v-else>—</template></template>
        <template #point="{ row }">{{ formatScore(row.point) }}</template>
      </DataTable>
    </BasePanel>
  </template>
</template>
