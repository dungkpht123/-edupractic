<script setup lang="ts">
import { computed, watch } from 'vue';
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
import RowActions from '@/components/RowActions.vue';
import StatusPill from '@/components/StatusPill.vue';
import { ask } from '@/composables/confirm';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { useListQuery } from '@/composables/useListQuery';
import { useResultActions } from '@/composables/useResultActions';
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
  const { NONE = 0, AGGREGATED = 0, HELD = 0, PUBLISHED = 0 } = data.value.counts;
  return [total('Tổng sinh viên', sumOf(data.value.counts)), done('Đã công bố', PUBLISHED), waiting('Chờ công bố', AGGREGATED), waiting('Đang tạm giữ', HELD), lacking('Chưa đủ phiếu', NONE)];
});
const canEdit = computed(() => session.acts('MANAGER') && isOpen.value);
const columns = computed<Column[]>(() => [
  { key: 'studentCode', label: 'Mã SV', nowrap: true }, { key: 'fullName', label: 'Họ và tên', nowrap: true }, { key: 'lecturerForm', label: 'Giảng viên' },
  { key: 'mentorForm', label: 'Cơ sở' }, { key: 'finalScore', label: 'Tổng kết', align: 'center' }, { key: 'letter', label: 'Điểm chữ', align: 'center' }, { key: 'point', label: 'Thang 4', align: 'center' }, { key: 'gradeLabel', label: 'Xếp loại', align: 'center', nowrap: true },
  { key: 'status', label: 'Tình trạng' }, ...(canEdit.value ? [{ key: 'actions', label: 'Thao tác', align: 'center' } as const] : []),
]);
const sides = [['lecturerForm', 'LECTURER'], ['mentorForm', 'MENTOR']] as const;

const { undecided, publish, recall } = useResultActions(() => plan.value!.id);
watch(() => plan.value?.id, () => { undecided.value = []; });
const reopenForm = (row: ResultRow, formId: string, kind: SupervisorKind) =>
  ask({
    title: t('Mở lại phiếu đánh giá'),
    message: t('Trả phiếu của {who} chấm cho {name} về trạng thái đang chấm. Kết quả được tính lại khi phiếu được nộp.', { who: supervisorLabel(kind).toLowerCase(), name: row.fullName }),
    confirmLabel: t('Mở lại'), needsReason: true, success: 'Đã mở lại phiếu.', run: (reason) => api.post(`/evaluations/${formId}/reopen`, { reason }),
  });
</script>

<template>
  <PlanSummary :stats="stats" />
  <p class="mb-3 px-1 text-base leading-relaxed text-muted">{{ t('Kết quả được tính ngay khi đủ phiếu của hai phía. Giảng viên phụ trách nhóm quyết định công bố, cán bộ quản lý công bố thay khi cần.') }}</p>
  <ListToolbar :search="list.search.value" :filtering="list.filtering.value" placeholder="Tìm kiếm trong danh sách (mã SV, họ tên, nhóm...)" :export-path="plan && `/plans/${plan.id}/results/export`" :export-query="list.params.value" :selection="picked" :total="data?.meta.total" @search="list.set({ search: $event })" @clear="list.clear()">
    <FilterSelect label="Tất cả tình trạng" :options="optionsOf('result')" :model-value="list.filters.value.status" @update:model-value="list.set({ status: $event })" />
    <RouterLink v-if="plan" :to="{ name: 'plans-detail', params: { id: plan.id }, query: { tab: 'evaluation' } }" class="link text-sm">{{ t('Xem tiêu chí và thang xếp loại') }}</RouterLink>
    <template v-if="canEdit" #actions>
      <BaseButton icon="publish" :disabled="!data?.counts?.AGGREGATED" @click="publish()">{{ t('Công bố kết quả') }}</BaseButton>
    </template>
  </ListToolbar>
  <NoticeBox v-if="undecided.length">{{ t('Chưa công bố {count} sinh viên vì còn minh chứng bắt buộc đang chờ duyệt: {list}.', { count: undecided.length, list: undecided.join(', ') }) }}</NoticeBox>
  <DataTable panel :columns="columns" :data="data" :error="error" :row-key="(row) => row.enrollmentId" :min-width="1060" empty="Không có sinh viên nào phù hợp." selectable :is-selected="picked.has" @toggle="picked.toggle" @toggle-page="picked.togglePage" @page="list.setPage" @page-size="list.setPageSize" @sort="list.setSort" :sort="list.sort.value" :dir="list.dir.value">
    <template #studentCode="{ row }"><RouterLink :to="{ name: 'students-detail', params: { id: row.enrollmentId } }" class="link">{{ row.studentCode }}</RouterLink></template>
    <template #fullName="{ row }"><b>{{ row.fullName }}</b><br /><span class="text-muted">{{ row.groupName ?? t('Chưa có nhóm') }}</span></template>
    <template v-for="[key, kind] in sides" :key="key" #[key]="{ row }">
      <StatusPill kind="evaluation" :value="row[key].status" />
      <span v-if="row[key].status === 'SUBMITTED'" class="mt-1 block">
        <b>{{ formatScore(row[key].score) }}</b>
        <button v-if="canEdit && row.status !== 'PUBLISHED'" type="button" class="link ml-2 text-xs" @click="reopenForm(row, row[key].id!, kind)">{{ t('Mở lại') }}</button>
      </span>
    </template>
    <template #finalScore="{ row }"><b>{{ formatScore(row.finalScore) }}</b></template>
    <template #letter="{ row }"><LetterGrade v-if="row.letter" :letter="row.letter" /><template v-else>—</template></template>
    <template #point="{ row }">{{ formatScore(row.point) }}</template>
    <template #status="{ row }"><StatusPill kind="result" :value="row.status" /><span v-if="row.holdReason" class="mt-1 block max-w-52 text-muted">{{ row.holdReason }}</span>
      <span v-if="row.finalScore !== null && row.status !== 'PUBLISHED' && row.evidence !== 'COMPLETE'" class="mt-1 block max-w-52 text-accent-ink">
        {{ row.evidence === 'WAITING' ? t('Chưa công bố được: minh chứng bắt buộc đang chờ duyệt') : t('Thiếu minh chứng bắt buộc') }}
      </span>
    </template>
    <template #actions="{ row }">
      <RowActions :actions="[
        row.status === 'PUBLISHED' ? { label: t('Thu hồi'), icon: 'sendBack', run: () => recall(row), isDanger: true } : row.status !== 'NONE' && row.evidence !== 'WAITING' && { label: t('Công bố'), icon: 'publish', run: () => publish([row]), isNext: true },
      ]" />
    </template>
  </DataTable>
</template>
