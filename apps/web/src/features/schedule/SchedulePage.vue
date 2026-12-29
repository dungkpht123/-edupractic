<script setup lang="ts">
import { CalendarDays, List } from '@lucide/vue';
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '@/api/client';
import type { ActivityRow, GroupRow, Items, Paged } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import LoadState from '@/components/LoadState.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import PlanSummary from '@/components/PlanSummary.vue';
import RowActions from '@/components/RowActions.vue';
import SegmentedControl from '@/components/SegmentedControl.vue';
import StatusPill from '@/components/StatusPill.vue';
import { ask } from '@/composables/confirm';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { useListQuery } from '@/composables/useListQuery';
import { useSelection } from '@/composables/useSelection';
import { formatTime, formatTimeRange } from '@/lib/format';
import { t } from '@/lib/i18n';
import { optionsOf } from '@/lib/labels';
import { done, missing, total, waiting } from '@/lib/stats';
import { useSessionStore } from '@/stores/session';
import ActivityForm from './ActivityForm.vue';
import AttendanceModal from './AttendanceModal.vue';
import ActivityCalendar from './ActivityCalendar.vue';
import HomeworkModal from './HomeworkModal.vue';

const session = useSessionStore();
const route = useRoute();
const { plan, planPath, isOpen, isWorking, select } = useCurrentPlan();
const list = useListQuery(['status', 'groupId']);
const picked = useSelection(() => `${plan.value?.id ?? ''}|${session.role}|${list.search.value}|${list.sort.value}|${list.dir.value}|${JSON.stringify(list.filters.value)}`);
const { data, error } = useApiQuery<Paged<ActivityRow>>(planPath('/activities'), list.params);
const view = ref<'calendar' | 'list'>('list');
const calendarMode = computed(() => view.value === 'calendar');
const calendarPath = computed(() => (calendarMode.value ? planPath('/activities')() : null));
const calendarQuery = computed(() => ({ ...list.params.value, page: 1, pageSize: 5000 }));
const { data: calendarData, error: calendarError } = useApiQuery<Paged<ActivityRow>>(calendarPath, calendarQuery, 60_000);
const stats = computed(() => {
  if (!data.value?.counts) return [];
  const { UPCOMING = 0, ONGOING = 0, OVERDUE = 0, COMPLETED = 0, CANCELLED = 0 } = data.value.counts;
  return [
    total('Tổng hoạt động', UPCOMING + ONGOING + OVERDUE + COMPLETED, CANCELLED > 0 && t('{count} đã hủy', { count: CANCELLED })), done('Hoàn thành', COMPLETED),
    waiting('Đang diễn ra', ONGOING), missing('Chưa thực hiện', UPCOMING + OVERDUE, OVERDUE > 0 && t('{count} đã kết thúc', { count: OVERDUE })),
  ];
});
const { data: groups } = useApiQuery<Items<GroupRow>>(planPath('/groups'));

const isStudent = computed(() => session.role === 'STUDENT');
const canPlan = computed(() => isWorking.value && session.acts('MANAGER', 'LECTURER', 'MENTOR'));
const canTake = computed(() => isOpen.value && session.acts('LECTURER', 'MENTOR'));
/** Attendance comes before completion, so the main button of a row changes once everyone is recorded. */
const isAttended = (row: ActivityRow) => row.attendanceDone >= row.attendanceTotal;
const canComplete = computed(() => isOpen.value && session.role !== 'STUDENT' && session.role !== 'LEADER');
const columns = computed<Column[]>(() => [
  { key: 'code', label: 'Mã', nowrap: true }, { key: 'title', label: 'Nội dung hoạt động' }, { key: 'startAt', label: 'Thời gian' },
  { key: 'groupName', label: 'Nhóm thực hiện', nowrap: true }, { key: 'display', label: 'Trạng thái' },
  { key: 'homework', label: 'Bài tập', nowrap: true },
  ...(isStudent.value ? [{ key: 'mine', label: 'Tham gia' } as const] : [{ key: 'attendanceDone', label: 'Điểm danh', align: 'center' } as const, { key: 'actions', label: 'Thao tác', align: 'center' } as const]),
]);

/** undefined: closed. null: a new activity. */
const editing = ref<ActivityRow | null>();
const attending = ref<ActivityRow>();
/** The session whose homework is open. */
const working = ref<ActivityRow>();
const focusId = computed(() => (typeof route.query.activity === 'string' ? route.query.activity : ''));
watch([focusId, () => route.query.open], async ([id, open]) => {
  if (!id) return;
  const row = await api.get<ActivityRow>(`/activities/${id}`);
  if (plan.value?.id !== row.planId) select(row.planId);
  view.value = 'list';
  if (list.search.value !== row.title) list.set({ search: row.title });
  if (open === 'homework') working.value = row;
  else if (session.role !== 'STUDENT' && row.status !== 'CANCELLED' && row.display !== 'UPCOMING') attending.value = row;
}, { immediate: true });
const complete = useAction((row: ActivityRow) => api.post(`/activities/${row.id}/complete`), { success: 'Đã đánh dấu hoàn thành.' });
const checkIn = useAction((row: ActivityRow) => api.post(`/activities/${row.id}/check-in`), { success: 'Đã ghi nhận bạn có mặt. Người hướng dẫn sẽ xác nhận điểm danh.' });
const cancel = (row: ActivityRow) =>
  ask({
    title: t('Hủy hoạt động'), message: t('Hủy "{title}" của {group}? Các thành viên sẽ nhận thông báo.', { title: row.title, group: row.groupName }),
    confirmLabel: t('Hủy hoạt động'), danger: true, needsReason: true, success: 'Đã hủy hoạt động.', run: (reason) => api.post(`/activities/${row.id}/cancel`, { reason }),
  });
</script>

<template>
  <PlanSummary :stats="stats" />
  <ListToolbar :search="list.search.value" :filtering="list.filtering.value" placeholder="Tìm kiếm trong danh sách (mã, nội dung hoạt động, nhóm...)" :export-path="plan && `/plans/${plan.id}/activities/export`" :export-query="list.params.value" :selection="picked" :total="data?.meta.total" @search="list.set({ search: $event })" @clear="list.clear()">
    <FilterSelect
      v-if="(groups?.data.length ?? 0) > 1"
      label="Tất cả nhóm"
      :options="groups!.data.map((g) => ({ value: g.id, label: g.name }))"
      :model-value="list.filters.value.groupId"
      @update:model-value="list.set({ groupId: $event })"
    />
    <FilterSelect label="Tất cả trạng thái" :options="optionsOf('activity')" :model-value="list.filters.value.status" @update:model-value="list.set({ status: $event })" />
    <template #actions>
      <SegmentedControl v-model="view" :options="[{ value: 'calendar', label: t('Lịch'), icon: CalendarDays }, { value: 'list', label: t('Danh sách'), icon: List }]" />
      <BaseButton icon="add" v-if="canPlan" @click="editing = null">{{ t('Thêm hoạt động') }}</BaseButton>
    </template>
  </ListToolbar>
  <ActivityCalendar v-if="calendarMode && calendarData" :activities="calendarData.data" />
  <LoadState v-else-if="calendarMode" :error="calendarError" />
  <DataTable v-else panel :columns="columns" :data="data" :error="error" :row-key="(row) => row.id" :min-width="isStudent ? 650 : 900" empty="Chưa có hoạt động nào." selectable :is-selected="picked.has" @toggle="picked.toggle" @toggle-page="picked.togglePage" @page="list.setPage" @page-size="list.setPageSize" @sort="list.setSort" :sort="list.sort.value" :dir="list.dir.value">
    <template #title="{ row }">
      <b>{{ row.title }}</b>
      <span v-if="row.location" class="block text-muted">{{ row.location }}</span>
      <span v-if="row.description" class="mt-1 block max-w-[50ch]">{{ row.description }}</span>
      <span v-if="row.cancelReason" class="mt-1 block text-muted">{{ t('Lý do hủy: {reason}', { reason: row.cancelReason }) }}</span>
    </template>
    <template #startAt="{ row }">{{ formatTimeRange(row.startAt, row.endAt) }}</template>
    <template #display="{ row }"><StatusPill kind="activity" :value="row.display" /></template>
    <template #mine="{ row }">
      <StatusPill v-if="row.mine?.status" kind="attendance" :value="row.mine.status" />
      <BaseButton icon="confirm" v-else-if="row.mine?.canCheckIn" size="sm" :disabled="checkIn.pending" @click="checkIn.execute(row)">{{ t('Xác nhận có mặt') }}</BaseButton>
      <span v-else-if="row.mine?.checkedInAt">{{ t('Đã báo có mặt lúc {time}', { time: formatTime(row.mine.checkedInAt) }) }}</span>
      <span v-else class="text-muted">{{ row.display === 'UPCOMING' || row.display === 'CANCELLED' ? '—' : t('Chưa điểm danh') }}</span>
    </template>
    <template #homework="{ row }">
      <button v-if="row.homework.total" type="button" class="link text-left" @click="working = row">
        {{ t('{count} bài', { count: row.homework.total }) }}
        <span v-if="row.homework.open" class="block text-xs font-bold text-accent-ink">{{ isStudent ? t('{count} chưa nộp', { count: row.homework.open }) : t('{count} chờ duyệt', { count: row.homework.open }) }}</span>
      </button>
      <button v-else-if="canTake && row.status !== 'CANCELLED'" type="button" class="link" @click="working = row">{{ t('Giao bài') }}</button>
      <span v-else class="text-muted">—</span>
    </template>
    <template #attendanceDone="{ row }">{{ row.attendanceDone }}/{{ row.attendanceTotal }}</template>
    <template #actions="{ row }">
      <RowActions :actions="[
        canComplete && (row.display === 'OVERDUE' || row.display === 'ONGOING') && isAttended(row) && { label: t('Hoàn thành'), icon: 'confirm', run: () => complete.execute(row), isNext: true, isDisabled: complete.pending },
        row.display !== 'UPCOMING' && row.status !== 'CANCELLED' && { label: canTake ? t('Điểm danh') : t('Xem điểm danh'), icon: canTake ? 'attendance' : 'view', run: () => (attending = row), isNext: canTake && row.status === 'PLANNED' && !isAttended(row) },
        canComplete && (row.display === 'OVERDUE' || row.display === 'ONGOING') && !isAttended(row) && { label: t('Hoàn thành'), icon: 'confirm', run: () => complete.execute(row), isDisabled: complete.pending },
        canPlan && row.status === 'PLANNED' && { label: t('Sửa'), icon: 'edit', run: () => (editing = row) },
        canPlan && row.status === 'PLANNED' && { label: t('Hủy'), icon: 'refuse', run: () => cancel(row), isDanger: true },
      ]" />
    </template>
  </DataTable>
  <ActivityForm v-if="editing !== undefined && plan" :plan="plan" :activity="editing" :groups="groups?.data ?? []" @close="editing = undefined" />
  <HomeworkModal v-if="working" :activity="working" :can-give="canTake && working.status !== 'CANCELLED'" @close="working = undefined" />
  <AttendanceModal v-if="attending" :activity="attending" :read-only="!canTake" @close="attending = undefined" />
</template>
