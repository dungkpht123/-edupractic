<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { api } from '@/api/client';
import type { JournalRow, Paged } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import PlanSummary from '@/components/PlanSummary.vue';
import StatusPill from '@/components/StatusPill.vue';
import { ask } from '@/composables/confirm';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { useListQuery } from '@/composables/useListQuery';
import { useMyEnrollment } from '@/composables/useMyEnrollment';
import { useSelection } from '@/composables/useSelection';
import { formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { optionsOf } from '@/lib/labels';
import { done, missing, sumOf, total, waiting } from '@/lib/stats';
import { useSessionStore } from '@/stores/session';
import JournalForm from './JournalForm.vue';
import JournalModal from './JournalModal.vue';

const session = useSessionStore();
const isStudent = computed(() => session.role === 'STUDENT');
const isSupervisor = computed(() => session.acts('LECTURER', 'MENTOR'));
const { plan, planPath, isOpen } = useCurrentPlan();
const { enrollmentId } = useMyEnrollment();
const list = useListQuery(['status', 'mine']);
const picked = useSelection(() => `${plan.value?.id ?? ''}|${session.role}|${list.search.value}|${list.sort.value}|${list.dir.value}|${JSON.stringify(list.filters.value)}`);
const { data, error } = useApiQuery<Paged<JournalRow>>(planPath('/journal'), list.params);
const stats = computed(() => {
  if (!data.value?.counts) return [];
  const { DRAFT = 0, SUBMITTED = 0, NEEDS_REVISION = 0, CONFIRMED = 0 } = data.value.counts;
  return [
    total('Tổng nhật ký', sumOf(data.value.counts), DRAFT > 0 && t('{count} bản nháp', { count: DRAFT })), done('Đã xác nhận', CONFIRMED), waiting('Chờ xác nhận', SUBMITTED),
    missing('Cần sửa', NEEDS_REVISION),
  ];
});

const columns = computed<Column[]>(() => [
  { key: 'day', label: 'Ngày', nowrap: true, sort: true },
  ...(isStudent.value ? [] : [{ key: 'studentCode', label: 'Mã SV', nowrap: true } as const, { key: 'fullName', label: 'Họ và tên' } as const]),
  { key: 'content', label: 'Nội dung công việc' }, { key: 'status', label: 'Trạng thái' }, { key: 'actions', label: 'Thao tác', align: 'right' },
]);
// A draft is seen by the student alone.
const statuses = computed(() => optionsOf('journal').filter((option) => isStudent.value || option.value !== 'DRAFT'));

/** undefined: closed. null: a new entry. */
const writing = ref<JournalRow | null>();
const opened = ref<JournalRow>();
const remove = (row: JournalRow) =>
  ask({
    title: t('Xóa nhật ký'), message: t('Xóa bản nháp nhật ký ngày {day}?', { day: formatDate(row.day) }), confirmLabel: t('Xóa'), danger: true,
    success: 'Đã xóa bản nháp.', run: () => api.delete(`/journal/${row.id}`),
  });
</script>

<template>
  <PlanSummary :stats="stats" />
  <ListToolbar :search="list.search.value" :filtering="list.filtering.value" placeholder="Tìm kiếm trong danh sách (mã SV, họ tên, nhóm...)" :export-path="plan && `/plans/${plan.id}/journal/export`" :export-query="list.params.value" :selection="picked" :total="data?.meta.total" @search="list.set({ search: $event })" @clear="list.clear()">
    <FilterSelect label="Tất cả trạng thái" :options="statuses" :model-value="list.filters.value.status" @update:model-value="list.set({ status: $event })" />
    <label v-if="isSupervisor" class="flex cursor-pointer items-center gap-2 text-base">
      <input type="checkbox" class="check" :checked="list.filters.value.mine === '1'" @change="list.set({ mine: ($event.target as HTMLInputElement).checked ? '1' : '' })" />
      <span>{{ t('Chỉ nhật ký chờ tôi xử lý') }}</span>
    </label>
    <template v-if="isStudent && isOpen && enrollmentId" #actions><BaseButton icon="add" @click="writing = null">{{ t('Viết nhật ký') }}</BaseButton></template>
  </ListToolbar>
  <DataTable panel :columns="columns" :data="data" :error="error" :row-key="(row) => row.id" :min-width="isStudent ? 650 : 860" empty="Chưa có nhật ký nào." selectable :is-selected="picked.has" @toggle="picked.toggle" @toggle-page="picked.togglePage" @page="list.setPage" @page-size="list.setPageSize" @sort="list.setSort" :sort="list.sort.value" :dir="list.dir.value">
    <template #day="{ row }"><b>{{ formatDate(row.day) }}</b></template>
    <template #studentCode="{ row }"><RouterLink :to="{ name: 'students-detail', params: { id: row.enrollmentId } }" class="link">{{ row.studentCode }}</RouterLink></template>
    <template #fullName="{ row }"><b>{{ row.fullName }}</b><br /><span class="text-muted">{{ row.groupName }}</span></template>
    <template #content="{ row }"><div class="line-clamp-3 max-w-[60ch] whitespace-pre-line">{{ row.content }}</div></template>
    <template #status="{ row }">
      <StatusPill kind="journal" :value="row.status" />
      <span v-if="row.checkedAt" class="mt-1 block text-xs text-muted">{{ t('Giảng viên đã kiểm tra') }}</span>
      <span v-if="row.status === 'NEEDS_REVISION' && row.reviewComment" class="mt-1 block max-w-[32ch] text-xs">{{ t('Góp ý: {comment}', { comment: row.reviewComment }) }}</span>
    </template>
    <template #actions="{ row }">
      <div class="flex justify-end gap-1.5">
        <template v-if="row.canEdit">
          <BaseButton icon="edit" size="sm" variant="light" @click="writing = row">{{ t('Sửa, nộp') }}</BaseButton>
          <BaseButton icon="delete" v-if="row.status === 'DRAFT'" size="sm" variant="dangerLight" @click="remove(row)">{{ t('Xóa') }}</BaseButton>
        </template>
        <BaseButton :icon="row.canConfirm || row.canCheck ? 'confirm' : 'view'" v-else size="sm" :variant="row.canConfirm || row.canCheck ? 'primary' : 'light'" @click="opened = row">{{ row.canConfirm ? t('Xác nhận') : row.canCheck ? t('Kiểm tra') : t('Xem') }}</BaseButton>
      </div>
    </template>
  </DataTable>
  <JournalForm v-if="writing !== undefined && plan && enrollmentId" :plan="plan" :enrollment-id="enrollmentId" :entry="writing" @close="writing = undefined" />
  <JournalModal v-if="opened" :entry="opened" @close="opened = undefined" />
</template>
