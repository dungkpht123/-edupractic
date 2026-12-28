<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { api } from '@/api/client';
import type { DelegationRow, GroupRow, Items } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import ExportButton from '@/components/ExportButton.vue';
import EmptyState from '@/components/EmptyState.vue';
import LoadState from '@/components/LoadState.vue';
import PlanSummary from '@/components/PlanSummary.vue';
import { ask } from '@/composables/confirm';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { t } from '@/lib/i18n';
import { done, missing, total } from '@/lib/stats';
import { useSessionStore } from '@/stores/session';
import DelegationForm from './DelegationForm.vue';
import GroupForm from './GroupForm.vue';

const session = useSessionStore();
const { plan, planPath, isWorking } = useCurrentPlan();
const { data, error } = useApiQuery<Items<DelegationRow>>(planPath('/delegations'));
const stats = computed(() => {
  if (!data.value) return [];
  const groups = data.value.data.flatMap((delegation) => delegation.groups);
  return [
    total('Tổng số nhóm', groups.length, t('{count} đoàn', { count: data.value.data.length })), done('Sinh viên đã xếp', groups.reduce((sum, group) => sum + group.studentCount, 0)),
    missing('Nhóm thiếu giảng viên', groups.filter((group) => !group.lecturerName).length), missing('Nhóm thiếu GV cơ sở', groups.filter((group) => !group.mentorName).length),
  ];
});
const canEdit = computed(() => session.acts('MANAGER') && isWorking.value);
const columns = computed<Column[]>(() => [
  { key: 'name', label: 'Tên nhóm', nowrap: true }, { key: 'studentCount', label: 'Số sinh viên', align: 'center' }, { key: 'lecturerName', label: 'Giảng viên phụ trách' },
  { key: 'mentorName', label: 'Giáo viên cơ sở' }, ...(canEdit.value ? [{ key: 'actions', label: 'Thao tác', align: 'right' } as const] : []),
]);

/** undefined: closed. null: a new delegation. */
const editingDelegation = ref<DelegationRow | null>();
const editingGroup = ref<{ delegation: DelegationRow; group: GroupRow | null }>();

const removeDelegation = (row: DelegationRow) =>
  ask({
    title: t('Xóa đoàn'), message: t('Xóa đoàn {code}?', { code: row.code }), confirmLabel: t('Xóa'), danger: true, success: 'Đã xóa đoàn.',
    run: () => api.delete(`/delegations/${row.id}`),
  });
const removeGroup = (row: GroupRow) =>
  ask({
    title: t('Xóa nhóm'), message: t('Xóa {name}?', { name: row.name }), confirmLabel: t('Xóa'), danger: true, success: 'Đã xóa nhóm.',
    run: () => api.delete(`/groups/${row.id}`),
  });
</script>

<template>
  <PlanSummary :stats="stats" />
  <div class="mb-4 flex flex-wrap items-center justify-end gap-2.5">
    <ExportButton v-if="plan" :path="`/plans/${plan.id}/groups/export`" />
    <BaseButton icon="add" v-if="canEdit" @click="editingDelegation = null">{{ t('Lập đoàn') }}</BaseButton>
  </div>
  <LoadState v-if="!data" :error="error" />
  <EmptyState v-else-if="data.data.length === 0">
    <template v-if="isWorking">{{ t('Chưa có đoàn nào. Cơ sở cần xác nhận tiếp nhận trước khi lập đoàn.') }}</template>
    <template v-else>{{ t('Chỉ phân công được sau khi kế hoạch đã được phê duyệt.') }}</template>
  </EmptyState>
  <section v-for="delegation in data?.data" v-else :key="delegation.id" class="mb-4 overflow-hidden rounded-panel border border-line bg-surface shadow-panel">
    <header class="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
      <div>
        <h3 class="text-base font-bold">{{ delegation.code }} · {{ delegation.hostSchoolName }}</h3>
        <p class="mt-1 text-sm text-muted">{{ t('Đã xếp {placed}/{quota} chỉ tiêu', { placed: delegation.placed, quota: delegation.quota }) }}</p>
      </div>
      <div v-if="canEdit" class="flex gap-1.5">
        <BaseButton icon="add" size="sm" variant="light" @click="editingGroup = { delegation, group: null }">{{ t('Thêm nhóm') }}</BaseButton>
        <BaseButton icon="edit" size="sm" variant="gray" @click="editingDelegation = delegation">{{ t('Đổi mã') }}</BaseButton>
        <BaseButton icon="delete" v-if="delegation.groups.length === 0" size="sm" variant="dangerLight" @click="removeDelegation(delegation)">{{ t('Xóa') }}</BaseButton>
      </div>
    </header>
    <DataTable :columns="columns" :data="{ data: delegation.groups }" :row-key="(row) => row.id" empty="Đoàn chưa có nhóm nào.">
      <template #name="{ row }"><RouterLink :to="{ name: 'groups-detail', params: { id: row.id } }" class="link">{{ row.name }}</RouterLink></template>
      <template #lecturerName="{ row }"><span :class="{ 'font-bold text-accent-ink': !row.lecturerName }">{{ row.lecturerName ?? t('Chưa phân công') }}</span></template>
      <template #mentorName="{ row }"><span :class="{ 'font-bold text-accent-ink': !row.mentorName }">{{ row.mentorName ?? t('Chưa phân công') }}</span></template>
      <template #actions="{ row }">
        <div class="flex justify-end gap-1.5">
          <BaseButton icon="assign" size="sm" variant="light" @click="editingGroup = { delegation, group: row }">{{ t('Phân công') }}</BaseButton>
          <BaseButton icon="delete" v-if="row.studentCount === 0" size="sm" variant="dangerLight" @click="removeGroup(row)">{{ t('Xóa') }}</BaseButton>
        </div>
      </template>
    </DataTable>
  </section>
  <DelegationForm v-if="editingDelegation !== undefined && plan" :plan-id="plan.id" :delegation="editingDelegation" @close="editingDelegation = undefined" />
  <GroupForm v-if="editingGroup" :delegation="editingGroup.delegation" :group="editingGroup.group" @close="editingGroup = undefined" />
</template>
