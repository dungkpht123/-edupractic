<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { api } from '@/api/client';
import type { Paged, ResultRow, SupervisorKind } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import LetterGrade from '@/components/LetterGrade.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import NoticeBox from '@/components/NoticeBox.vue';
import PlanSummary from '@/components/PlanSummary.vue';
import StatusPill from '@/components/StatusPill.vue';
import { ask } from '@/composables/confirm';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { useListQuery } from '@/composables/useListQuery';
import { useSelection } from '@/composables/useSelection';
import { formatScore } from '@/lib/format';
import { t } from '@/lib/i18n';
import { optionsOf, supervisorLabel } from '@/lib/labels';
import { done, missing as lacking, sumOf, total, waiting } from '@/lib/stats';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const { plan, planPath, isOpen } = useCurrentPlan();
const list = useListQuery(['status']);
const picked = useSelection(() => `${plan.value?.id ?? ''}|${session.role}|${list.search.value}|${list.sort.value}|${list.dir.value}|${JSON.stringify(list.filters.value)}`);
const { data, error } = useApiQuery<Paged<ResultRow>>(planPath('/results'), list.params);
const stats = computed(() => {
  if (!data.value?.counts) return [];
  const { NONE = 0, AGGREGATED = 0, PUBLISHED = 0 } = data.value.counts;
  return [total('Tổng sinh viên', sumOf(data.value.counts)), done('Đã công bố', PUBLISHED), waiting('Chờ công bố', AGGREGATED), lacking('Chưa tổng hợp', NONE)];
});
const canEdit = computed(() => session.acts('MANAGER') && isOpen.value);
const columns = computed<Column[]>(() => [
  { key: 'studentCode', label: 'Mã SV', nowrap: true }, { key: 'fullName', label: 'Họ và tên' }, { key: 'lecturerForm', label: 'Phiếu giảng viên' },
  { key: 'mentorForm', label: 'Phiếu cơ sở' }, { key: 'finalScore', label: 'Tổng kết', align: 'right' }, { key: 'letter', label: 'Điểm chữ', align: 'center' }, { key: 'point', label: 'Thang 4', align: 'right' }, { key: 'gradeLabel', label: 'Xếp loại' }, { key: 'proposedGrade', label: 'Giảng viên đề xuất' },
  { key: 'status', label: 'Tình trạng tổng hợp' }, ...(canEdit.value ? [{ key: 'actions', label: 'Thao tác', align: 'right' } as const] : []),
]);
const sides = [['lecturerForm', 'LECTURER'], ['mentorForm', 'MENTOR']] as const;

const missing = ref<string[]>([]);
const aggregate = useAction(() => api.post<{ created: number; missing: string[] }>(`/plans/${plan.value!.id}/results/aggregate`), {
  success: ({ created }) => (created ? t('Đã tổng hợp kết quả của {count} sinh viên.', { count: created }) : t('Chưa có thêm sinh viên nào đủ phiếu để tổng hợp.')),
  done: (result) => (missing.value = result.missing),
});
const undecided = ref<string[]>([]);
const published = ref<number | null>(null);
watch(() => plan.value?.id, () => { undecided.value = []; published.value = null; missing.value = []; });
const publish = () =>
  ask({
    title: t('Công bố kết quả'),
    message: t('Sinh viên đã tổng hợp sẽ thấy điểm và xếp loại. Ai còn thiếu minh chứng bắt buộc sẽ bị ghi nhận Không hoàn thành. Ai còn minh chứng bắt buộc đang chờ duyệt sẽ được để lại lần sau.'),
    confirmLabel: t('Công bố'), success: 'Đã công bố kết quả.',
    run: async () => {
      const result = await api.post<{ published: number; undecided: string[] }>(`/plans/${plan.value!.id}/results/publish`);
      published.value = result.published;
      undecided.value = result.undecided;
    },
  });
const reopenResult = (row: ResultRow) =>
  ask({
    title: t('Mở lại kết quả'),
    message: row.status === 'PUBLISHED'
      ? t('Hủy kết quả tổng hợp của {name} để sửa phiếu đánh giá. Sinh viên sẽ không còn thấy kết quả này và sẽ nhận được thông báo.', { name: row.fullName })
      : t('Hủy kết quả tổng hợp của {name} để sửa phiếu đánh giá.', { name: row.fullName }),
    confirmLabel: t('Mở lại'), needsReason: true, success: 'Đã mở lại kết quả.', run: (reason) => api.post(`/enrollments/${row.enrollmentId}/result/reopen`, { reason }),
  });
const reopenForm = (row: ResultRow, formId: string, kind: SupervisorKind) =>
  ask({
    title: t('Mở lại phiếu đánh giá'),
    message: t('Trả phiếu của {who} chấm cho {name} về trạng thái đang chấm.', { who: supervisorLabel(kind).toLowerCase(), name: row.fullName }),
    confirmLabel: t('Mở lại'), needsReason: true, success: 'Đã mở lại phiếu.', run: (reason) => api.post(`/evaluations/${formId}/reopen`, { reason }),
  });
</script>

<template>
  <PlanSummary :stats="stats" />
  <p class="mb-3 px-1 text-base leading-relaxed text-muted">{{ t('Kết quả tổng hợp từ phiếu đã nộp của giảng viên hướng dẫn và giáo viên cơ sở.') }}</p>
  <ListToolbar :search="list.search.value" :filtering="list.filtering.value" placeholder="Tìm kiếm trong danh sách (mã SV, họ tên, nhóm...)" :export-path="plan && `/plans/${plan.id}/results/export`" :export-query="list.params.value" :selection="picked" :total="data?.meta.total" @search="list.set({ search: $event })" @clear="list.clear()">
    <FilterSelect label="Tất cả tình trạng" :options="optionsOf('result')" :model-value="list.filters.value.status" @update:model-value="list.set({ status: $event })" />
    <RouterLink v-if="plan" :to="{ name: 'plans-detail', params: { id: plan.id }, query: { tab: 'evaluation' } }" class="link text-sm">{{ t('Xem tiêu chí và thang xếp loại') }}</RouterLink>
    <template v-if="canEdit" #actions>
      <BaseButton variant="light" :pending="aggregate.pending" @click="aggregate.execute()">{{ t('Tổng hợp kết quả') }}</BaseButton>
      <BaseButton @click="publish">{{ t('Công bố kết quả') }}</BaseButton>
    </template>
  </ListToolbar>
  <NoticeBox v-if="missing.length">{{ t('Chưa tổng hợp được {count} sinh viên vì thiếu phiếu đã nộp: {list}.', { count: missing.length, list: missing.join(', ') }) }}</NoticeBox>
  <NoticeBox v-if="published !== null">{{ t('Đã công bố {count} sinh viên.', { count: published }) }}</NoticeBox>
  <NoticeBox v-if="undecided.length">{{ t('Chưa công bố {count} sinh viên vì còn minh chứng bắt buộc đang chờ duyệt: {list}. Hãy duyệt rồi công bố tiếp. Sinh viên đã công bố không nhận thêm thông báo.', { count: undecided.length, list: undecided.join(', ') }) }}</NoticeBox>
  <DataTable panel :columns="columns" :data="data" :error="error" :row-key="(row) => row.enrollmentId" :min-width="1160" empty="Không có sinh viên nào phù hợp." selectable :is-selected="picked.has" @toggle="picked.toggle" @toggle-page="picked.togglePage" @page="list.setPage" @page-size="list.setPageSize" @sort="list.setSort" :sort="list.sort.value" :dir="list.dir.value">
    <template #studentCode="{ row }"><RouterLink :to="{ name: 'students-detail', params: { id: row.enrollmentId } }" class="link">{{ row.studentCode }}</RouterLink></template>
    <template #fullName="{ row }"><b>{{ row.fullName }}</b><br /><span class="text-muted">{{ row.groupName ?? t('Chưa có nhóm') }}</span></template>
    <template v-for="[key, kind] in sides" :key="key" #[key]="{ row }">
      <StatusPill kind="evaluation" :value="row[key].status" />
      <span v-if="row[key].status === 'SUBMITTED'" class="mt-1 block">
        <b>{{ formatScore(row[key].score) }}</b>
        <button v-if="canEdit && row.status === 'NONE'" type="button" class="link ml-2 text-xs" @click="reopenForm(row, row[key].id!, kind)">{{ t('Mở lại') }}</button>
      </span>
    </template>
    <template #finalScore="{ row }"><b>{{ formatScore(row.finalScore) }}</b></template>
    <template #letter="{ row }"><LetterGrade v-if="row.letter" :letter="row.letter" /><template v-else>—</template></template>
    <template #point="{ row }">{{ formatScore(row.point) }}</template>
    <template #status="{ row }"><StatusPill kind="result" :value="row.status" /></template>
    <template #actions="{ row }"><BaseButton v-if="row.status !== 'NONE'" size="sm" variant="gray" @click="reopenResult(row)">{{ t('Mở lại') }}</BaseButton></template>
  </DataTable>
</template>
