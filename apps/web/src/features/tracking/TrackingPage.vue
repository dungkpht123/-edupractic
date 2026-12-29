<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import type { EvidenceRow, Items, Paged, Requirement } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import LoadState from '@/components/LoadState.vue';
import PlanSummary from '@/components/PlanSummary.vue';
import RowActions from '@/components/RowActions.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { useListQuery } from '@/composables/useListQuery';
import { useSelection } from '@/composables/useSelection';
import { useMyEnrollment } from '@/composables/useMyEnrollment';
import { formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { optionsOf, supervisorLabel } from '@/lib/labels';
import { done, missing, sumOf, total, waiting } from '@/lib/stats';
import { useSessionStore } from '@/stores/session';
import ClosuresModal from './ClosuresModal.vue';
import EvidenceList from './EvidenceList.vue';
import EvidenceModal from './EvidenceModal.vue';

const session = useSessionStore();
const isStudent = computed(() => session.role === 'STUDENT');
const isSupervisor = computed(() => session.acts('LECTURER', 'MENTOR'));
const { plan, planPath, isOpen, select } = useCurrentPlan();
const canClose = computed(() => isOpen.value && session.canOpen(['LECTURER'], ['evidence.close']));
const closing = ref(false);
const { enrollmentId, error: enrollmentError } = useMyEnrollment();
// A notice links to an item, which may belong to another plan than the one on screen. The list waits until the right one is chosen.
const route = useRoute();
const linkedItem = computed(() => (isStudent.value && typeof route.query.item === 'string' ? route.query.item : null));
const { data: linked, isLoading: isFinding } = useApiQuery<{ id: string; planId: string }>(() => (linkedItem.value ? `/requirements/${linkedItem.value}` : null));
watch(linked, (value) => { if (value && linkedItem.value) select(value.planId); }, { immediate: true });

const list = useListQuery(['status', 'requirementId', 'mine']);
const picked = useSelection(() => `${plan.value?.id ?? ''}|${session.role}|${list.search.value}|${list.sort.value}|${list.dir.value}|${JSON.stringify(list.filters.value)}`);
const submissionsPath = planPath('/submissions');
const { data, error } = useApiQuery<Paged<EvidenceRow>>(() => (isStudent.value ? null : submissionsPath()), list.params);
const stats = computed(() => {
  if (!data.value?.counts) return [];
  const { NOT_SUBMITTED = 0, SUBMITTED = 0, NEEDS_REVISION = 0, CONFIRMED = 0 } = data.value.counts;
  return [
    total('Tổng hồ sơ phải nộp', sumOf(data.value.counts)), done('Đã xác nhận', CONFIRMED), waiting('Chờ duyệt', SUBMITTED),
    missing('Chưa nộp', NOT_SUBMITTED + NEEDS_REVISION, NEEDS_REVISION > 0 && t('{count} cần bổ sung', { count: NEEDS_REVISION })),
  ];
});
const { data: requirements } = useApiQuery<Items<Requirement>>(planPath('/requirements'));
const opened = ref<EvidenceRow | null>(null);

const columns: Column[] = [
  { key: 'studentCode', label: 'Mã SV', nowrap: true }, { key: 'fullName', label: 'Họ và tên' }, { key: 'requirementTitle', label: 'Tên hồ sơ/minh chứng' },
  { key: 'dueAt', label: 'Hạn nộp', nowrap: true }, { key: 'reviewerKind', label: 'Người phụ trách' }, { key: 'status', label: 'Tình trạng' },
  { key: 'actions', label: 'Thao tác', align: 'center' },
];
</script>

<template>
  <PlanSummary :stats="stats" />
  <template v-if="isStudent">
    <EvidenceList v-if="enrollmentId && !isFinding" :key="enrollmentId" :enrollment-id="enrollmentId" />
    <LoadState v-else :error="enrollmentError" />
  </template>
  <template v-else>
    <ListToolbar :search="list.search.value" :filtering="list.filtering.value" placeholder="Tìm kiếm trong danh sách (mã SV, họ tên, nhóm...)" :export-path="plan && `/plans/${plan.id}/submissions/export`" :export-query="list.params.value" :selection="picked" :total="data?.meta.total" @search="list.set({ search: $event })" @clear="list.clear()">
      <FilterSelect
        label="Tất cả hạng mục"
        :options="(requirements?.data ?? []).map((r) => ({ value: r.id, label: r.title }))"
        :model-value="list.filters.value.requirementId"
        @update:model-value="list.set({ requirementId: $event })"
      />
      <FilterSelect label="Tất cả tình trạng" :options="optionsOf('evidence')" :model-value="list.filters.value.status" @update:model-value="list.set({ status: $event })" />
      <label v-if="isSupervisor" class="flex cursor-pointer items-center gap-2 px-1 text-sm">
        <input type="checkbox" class="check" :checked="list.filters.value.mine === '1'" @change="list.set({ mine: list.filters.value.mine ? '' : '1' })" />
        <span>{{ t('Chỉ hồ sơ chờ tôi duyệt') }}</span>
      </label>
      <template v-if="canClose" #actions><BaseButton icon="lock" @click="closing = true">{{ t('Đóng, mở nhận bài') }}</BaseButton></template>
    </ListToolbar>
    <DataTable panel :columns="columns" :data="data" :error="error" :row-key="(row) => `${row.enrollmentId}:${row.requirementId}`" :min-width="820" empty="Không có hồ sơ nào phù hợp." selectable :is-selected="picked.has" @toggle="picked.toggle" @toggle-page="picked.togglePage" @page="list.setPage" @page-size="list.setPageSize" @sort="list.setSort" :sort="list.sort.value" :dir="list.dir.value">
      <template #studentCode="{ row }"><RouterLink :to="{ name: 'students-detail', params: { id: row.enrollmentId } }" class="link">{{ row.studentCode }}</RouterLink></template>
      <template #fullName="{ row }"><b>{{ row.fullName }}</b><br /><span class="text-muted">{{ row.groupName ?? t('Chưa có nhóm') }}</span></template>
      <template #requirementTitle="{ row }">{{ row.requirementTitle }}<span v-if="!row.isMandatory" class="text-muted"> ({{ t('không bắt buộc') }})</span></template>
      <template #dueAt="{ row }">{{ formatDate(row.dueAt) }}<span v-if="row.isClosed" class="mt-0.5 block text-xs font-semibold text-accent-ink">{{ t('Đã đóng nhận bài') }}</span></template>
      <template #reviewerKind="{ row }">{{ supervisorLabel(row.reviewerKind) }}</template>
      <template #status="{ row }">
        <StatusPill kind="evidence" :value="row.status" />
        <span v-if="row.submittedAt" class="mt-1 block text-xs text-muted">
          {{ t('Nộp {date}', { date: formatDate(row.submittedAt) }) }}<b v-if="row.isLate" class="text-accent-ink"> ({{ t('trễ hạn') }})</b>
        </span>
      </template>
      <template #actions="{ row }">
        <RowActions :actions="[
          row.canReview && { label: t('Duyệt'), icon: 'confirm', run: () => (opened = row), isNext: true },
          !row.canReview && row.submissionId !== null && { label: t('Xem'), icon: 'view', run: () => (opened = row) },
        ]" />
      </template>
    </DataTable>
  </template>
  <ClosuresModal v-if="closing && plan" :plan-id="plan.id" @close="closing = false" />
  <EvidenceModal v-if="opened" :enrollment-id="opened.enrollmentId" :requirement-id="opened.requirementId" :student-name="opened.fullName" @close="opened = null" />
</template>
