<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { api } from '@/api/client';
import type { EnrollmentRow, GroupRow, Items, Paged } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import NoPlan from '@/components/NoPlan.vue';
import PlanSummary from '@/components/PlanSummary.vue';
import StatusPill from '@/components/StatusPill.vue';
import { ask } from '@/composables/confirm';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { useListQuery } from '@/composables/useListQuery';
import { useSelection } from '@/composables/useSelection';
import { optionsOf } from '@/lib/labels';
import { useSessionStore } from '@/stores/session';
import { t } from '@/lib/i18n';
import { done, missing, sumOf, total, waiting } from '@/lib/stats';
import AddEnrollments from './AddEnrollments.vue';

const session = useSessionStore();
const { plan, planPath } = useCurrentPlan();
const list = useListQuery(['status', 'groupId']);
const picked = useSelection(() => `${plan.value?.id ?? ''}|${session.role}|${list.search.value}|${list.sort.value}|${list.dir.value}|${JSON.stringify(list.filters.value)}`);
const { data, error } = useApiQuery<Paged<EnrollmentRow>>(planPath('/enrollments'), list.params);
const stats = computed(() => {
  if (!data.value?.counts) return [];
  const { PENDING = 0, CONFIRMED = 0, ONGOING = 0, COMPLETED = 0, NOT_COMPLETED = 0, WITHDRAWN = 0 } = data.value.counts;
  return [
    total('Tổng sinh viên', sumOf(data.value.counts) - WITHDRAWN, WITHDRAWN > 0 && t('{count} đã rút', { count: WITHDRAWN })),
    done('Đã hoàn thành', COMPLETED, NOT_COMPLETED > 0 && t('{count} không hoàn thành', { count: NOT_COMPLETED })), waiting('Đang tham gia', CONFIRMED + ONGOING), missing('Chờ xác nhận', PENDING),
  ];
});
const { data: groups } = useApiQuery<Items<GroupRow>>(planPath('/groups'));

const isManager = computed(() => session.acts('MANAGER', 'SUPER_ADMIN'));
const canEdit = computed(() => isManager.value && ['DRAFT', 'APPROVED', 'PUBLISHED'].includes(plan.value?.status ?? ''));
const columns = computed<Column[]>(() => [
  { key: 'studentCode', label: 'Mã SV', nowrap: true, sort: true }, { key: 'fullName', label: 'Họ và tên', sort: true }, { key: 'className', label: 'Ngành/lớp' }, { key: 'cohort', label: 'Khóa học', nowrap: true },
  { key: 'groupName', label: 'Nhóm', nowrap: true }, { key: 'hostSchoolName', label: 'Cơ sở tiếp nhận' }, { key: 'display', label: 'Trạng thái' },
  ...(canEdit.value ? [{ key: 'actions', label: 'Thao tác', align: 'right' } as const] : []),
]);
const groupOptions = computed(() => [...(groups.value?.data ?? []).map((g) => ({ value: g.id, label: g.name })), { value: 'none', label: t('Chưa có nhóm') }]);

const adding = ref(false);
const confirm = useAction((row: EnrollmentRow) => api.post(`/enrollments/${row.id}/confirm`), { success: (_, row) => t('Đã xác nhận {name}.', { name: row.fullName }) });
const remove = (row: EnrollmentRow) =>
  ask({
    title: t('Bỏ ghi danh'), message: t('Bỏ {name} khỏi danh sách của đợt này? Hồ sơ sinh viên vẫn được giữ.', { name: row.fullName }),
    confirmLabel: t('Bỏ ghi danh'), danger: true, success: 'Đã bỏ ghi danh.', run: () => api.delete(`/enrollments/${row.id}`),
  });
const withdraw = (row: EnrollmentRow) =>
  ask({
    title: t('Rút khỏi đợt kiến tập'), message: t('{name} sẽ không còn được tính trong nhóm và chỉ tiêu. Thao tác này không hoàn tác được.', { name: row.fullName }),
    confirmLabel: t('Rút khỏi đợt'), danger: true, needsReason: true, success: 'Đã ghi nhận rút khỏi đợt.',
    run: (reason) => api.post(`/enrollments/${row.id}/withdraw`, { reason }),
  });
</script>

<template>
  <template v-if="plan">
    <PlanSummary :stats="stats" />
    <ListToolbar :search="list.search.value" :filtering="list.filtering.value" placeholder="Tìm kiếm trong danh sách (mã SV, họ tên, lớp, nhóm...)" :export-path="plan && `/plans/${plan.id}/enrollments/export`" :export-query="list.params.value" :selection="picked" :total="data?.meta.total" @search="list.set({ search: $event })" @clear="list.clear()">
      <FilterSelect label="Tất cả trạng thái" :options="optionsOf('enrollment')" :model-value="list.filters.value.status" @update:model-value="list.set({ status: $event })" />
      <FilterSelect label="Tất cả nhóm" :options="groupOptions" :model-value="list.filters.value.groupId" @update:model-value="list.set({ groupId: $event })" />
      <template v-if="canEdit" #actions><BaseButton icon="addPerson" @click="adding = true">{{ t('Thêm vào đợt') }}</BaseButton></template>
    </ListToolbar>
    <DataTable panel :columns="columns" :data="data" :error="error" :row-key="(row) => row.id" empty="Không có sinh viên nào phù hợp." selectable :is-selected="picked.has" @toggle="picked.toggle" @toggle-page="picked.togglePage" @page="list.setPage" @page-size="list.setPageSize" @sort="list.setSort" :sort="list.sort.value" :dir="list.dir.value">
      <template #studentCode="{ row }"><RouterLink :to="{ name: 'students-detail', params: { id: row.id } }" class="link">{{ row.studentCode }}</RouterLink></template>
      <template #fullName="{ row }"><b>{{ row.fullName }}</b></template>
      <template #display="{ row }"><StatusPill kind="enrollment" :value="row.display" /></template>
      <template #actions="{ row }">
        <div class="flex justify-end gap-1.5">
          <template v-if="row.status === 'PENDING'">
            <BaseButton icon="confirm" size="sm" variant="light" :disabled="confirm.pending" @click="confirm.execute(row)">{{ t('Xác nhận') }}</BaseButton>
            <BaseButton icon="removePerson" size="sm" variant="dangerLight" @click="remove(row)">{{ t('Bỏ ghi danh') }}</BaseButton>
          </template>
          <BaseButton icon="withdraw" v-else-if="row.status === 'CONFIRMED'" size="sm" variant="dangerLight" @click="withdraw(row)">{{ t('Rút khỏi đợt') }}</BaseButton>
        </div>
      </template>
    </DataTable>
  </template>
  <NoPlan v-else />
  <AddEnrollments v-if="adding && plan" :plan="plan" @close="adding = false" />
</template>
