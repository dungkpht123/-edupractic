<script setup lang="ts">
import { Plus } from '@lucide/vue';
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { api } from '@/api/client';
import type { FeedbackRow, Paged } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import LoadState from '@/components/LoadState.vue';
import PlanSummary from '@/components/PlanSummary.vue';
import StatusPill from '@/components/StatusPill.vue';
import { ask } from '@/composables/confirm';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { useListQuery } from '@/composables/useListQuery';
import { useSelection } from '@/composables/useSelection';
import { useMyEnrollment } from '@/composables/useMyEnrollment';
import { formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { optionsOf, supervisorLabel, supervisorOptions } from '@/lib/labels';
import { done, total, waiting } from '@/lib/stats';
import { useSessionStore } from '@/stores/session';
import EnrollmentFeedback from './EnrollmentFeedback.vue';
import FeedbackForm from './FeedbackForm.vue';

const session = useSessionStore();
const isStudent = computed(() => session.role === 'STUDENT');
const isSupervisor = computed(() => session.role === 'LECTURER' || session.role === 'MENTOR');
const { plan, planId, planPath, isOpen } = useCurrentPlan();
const { enrollmentId, error: enrollmentError } = useMyEnrollment();

const list = useListQuery(['status', 'authorKind']);
const picked = useSelection(() => `${plan.value?.id ?? ''}|${session.role}|${list.search.value}|${list.sort.value}|${list.dir.value}|${JSON.stringify(list.filters.value)}`);
const feedbackPath = planPath('/feedbacks');
const { data, error } = useApiQuery<Paged<FeedbackRow>>(() => (isStudent.value ? null : feedbackPath()), list.params);
const stats = computed(() => {
  if (!data.value?.counts) return [];
  const { LECTURER = 0, MENTOR = 0, DRAFT = 0 } = data.value.counts;
  return [
    total('Nhận xét đã gửi', LECTURER + MENTOR), done('Của giảng viên', LECTURER), done('Của giáo viên cơ sở', MENTOR),
    ...(isSupervisor.value ? [waiting('Bản nháp', DRAFT)] : []),
  ];
});

const columns = computed<Column[]>(() => [
  { key: 'studentCode', label: 'Mã SV', nowrap: true }, { key: 'fullName', label: 'Họ và tên' }, { key: 'content', label: 'Nội dung hướng dẫn/nhận xét' },
  { key: 'authorName', label: 'Người thực hiện' }, { key: 'updatedAt', label: 'Ngày cập nhật', nowrap: true }, { key: 'status', label: 'Trạng thái' },
  ...(isSupervisor.value ? [{ key: 'actions', label: 'Thao tác', align: 'right' } as const] : []),
]);
const writing = ref(false);
const editing = ref<FeedbackRow>();
const isOwnDraft = (row: FeedbackRow) => isOpen.value && row.status === 'DRAFT' && row.authorId === session.user!.id;
const remove = (row: FeedbackRow) =>
  ask({
    title: t('Xóa bản nháp'), message: t('Xóa bản nháp nhận xét cho {name}?', { name: row.fullName }), confirmLabel: t('Xóa'), danger: true,
    success: 'Đã xóa bản nháp.', run: () => api.delete(`/feedbacks/${row.id}`),
  });
function closeForm() {
  writing.value = false;
  editing.value = undefined;
}
</script>

<template>
  <PlanSummary :stats="stats" />
  <template v-if="isStudent">
    <EnrollmentFeedback v-if="enrollmentId && planId" :enrollment="{ id: enrollmentId, planId }" />
    <LoadState v-else :error="enrollmentError" />
  </template>
  <template v-else>
    <ListToolbar :search="list.search.value" :filtering="list.filtering.value" placeholder="Tìm kiếm trong danh sách (mã SV, họ tên, nội dung...)" :export-path="plan && `/plans/${plan.id}/feedbacks/export`" :export-query="list.params.value" :selection="picked" :total="data?.meta.total" @search="list.set({ search: $event })" @clear="list.clear()">
      <FilterSelect label="Tất cả người viết" :options="supervisorOptions()" :model-value="list.filters.value.authorKind" @update:model-value="list.set({ authorKind: $event })" />
      <FilterSelect v-if="isSupervisor" label="Tất cả trạng thái" :options="optionsOf('feedback')" :model-value="list.filters.value.status" @update:model-value="list.set({ status: $event })" />
      <template v-if="isSupervisor && isOpen" #actions><BaseButton @click="writing = true"><Plus :size="15" /><span>{{ t('Viết nhận xét') }}</span></BaseButton></template>
    </ListToolbar>
    <DataTable panel :columns="columns" :data="data" :error="error" :row-key="(row) => row.id" :min-width="860" empty="Chưa có nhận xét nào." selectable :is-selected="picked.has" @toggle="picked.toggle" @toggle-page="picked.togglePage" @page="list.setPage" @page-size="list.setPageSize" @sort="list.setSort" :sort="list.sort.value" :dir="list.dir.value">
      <template #studentCode="{ row }"><RouterLink :to="{ name: 'students-detail', params: { id: row.enrollmentId } }" class="link">{{ row.studentCode }}</RouterLink></template>
      <template #fullName="{ row }"><b>{{ row.fullName }}</b></template>
      <template #content="{ row }">
        <div class="max-w-[46ch] whitespace-pre-line">{{ row.content }}</div>
        <span v-if="row.activityTitle" class="mt-1 block text-xs text-muted">{{ t('Về hoạt động: {title}', { title: row.activityTitle }) }}</span>
      </template>
      <template #authorName="{ row }">{{ row.authorName }}<br /><span class="text-muted">{{ supervisorLabel(row.authorKind) }}</span></template>
      <template #updatedAt="{ row }">{{ formatDate(row.updatedAt) }}</template>
      <template #status="{ row }"><StatusPill kind="feedback" :value="row.status" /></template>
      <template #actions="{ row }">
        <div v-if="isOwnDraft(row)" class="flex justify-end gap-1.5">
          <BaseButton size="sm" variant="light" @click="editing = row">{{ t('Sửa, gửi') }}</BaseButton>
          <BaseButton size="sm" variant="gray" @click="remove(row)">{{ t('Xóa') }}</BaseButton>
        </div>
      </template>
    </DataTable>
  </template>
  <FeedbackForm v-if="(writing || editing) && planId" :plan-id="planId" :draft="editing" :open="isOpen" @close="closeForm" />
</template>
