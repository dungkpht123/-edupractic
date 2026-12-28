<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { api } from '@/api/client';
import type { Items, PlanRow, PlanSchoolRow } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import ExportButton from '@/components/ExportButton.vue';
import StatusPill from '@/components/StatusPill.vue';
import { ask } from '@/composables/confirm';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { t } from '@/lib/i18n';
import { useSessionStore } from '@/stores/session';
import PlanSchoolForm from './PlanSchoolForm.vue';

/** Schools of one plan. Used on the schools page and on the plan page. */
const props = defineProps<{ plan: PlanRow; title: string }>();
const session = useSessionStore();
const path = computed(() => `/plans/${props.plan.id}/host-schools`);
const { data, error } = useApiQuery<Items<PlanSchoolRow>>(path);

const isWorking = computed(() => ['APPROVED', 'PUBLISHED'].includes(props.plan.status));
const canEdit = computed(() => session.acts('MANAGER') && (props.plan.status === 'DRAFT' || isWorking.value));
const columns = computed<Column[]>(() => [
  { key: 'code', label: 'Mã cơ sở', nowrap: true }, { key: 'name', label: 'Tên cơ sở' }, { key: 'placed', label: 'Đã xếp / chỉ tiêu', align: 'center' },
  { key: 'status', label: 'Trạng thái' }, ...(canEdit.value ? [{ key: 'actions', label: 'Thao tác', align: 'right' } as const] : []),
]);

/** undefined: closed. null: adds a school. */
const editing = ref<PlanSchoolRow | null>();
const confirm = useAction((row: PlanSchoolRow) => api.post(`${path.value}/${row.hostSchoolId}/confirm`), { success: 'Đã ghi nhận cơ sở đồng ý tiếp nhận.' });
const decline = (row: PlanSchoolRow) =>
  ask({
    title: t('Ghi nhận từ chối'), message: t('{name} không tiếp nhận sinh viên trong đợt này?', { name: row.name }), confirmLabel: t('Ghi nhận từ chối'),
    success: 'Đã ghi nhận cơ sở từ chối.', run: () => api.post(`${path.value}/${row.hostSchoolId}/decline`),
  });
const remove = (row: PlanSchoolRow) =>
  ask({
    title: t('Gỡ cơ sở khỏi đợt'), message: t('Gỡ {name} khỏi đợt này? Cơ sở vẫn còn trong danh bạ.', { name: row.name }), confirmLabel: t('Gỡ khỏi đợt'), danger: true,
    success: 'Đã gỡ cơ sở khỏi đợt.', run: () => api.delete(`${path.value}/${row.hostSchoolId}`),
  });
</script>

<template>
  <BasePanel :title="title" :description="t('Chỉ tiêu và tình trạng tiếp nhận của từng cơ sở. Chỉ lập được đoàn tại cơ sở đã xác nhận.')">
    <template #actions>
      <ExportButton :path="`${path}/export`" />
      <BaseButton icon="add" v-if="canEdit" @click="editing = null">{{ t('Thêm cơ sở') }}</BaseButton>
    </template>
    <DataTable :columns="columns" :data="data" :error="error" :row-key="(row) => row.hostSchoolId" empty="Đợt này chưa có cơ sở tiếp nhận nào.">
      <template #code="{ row }"><RouterLink :to="{ name: 'schools-detail', params: { id: row.hostSchoolId } }" class="link">{{ row.code }}</RouterLink></template>
      <template #name="{ row }"><b>{{ row.name }}</b><br /><span class="text-muted">{{ row.note ?? row.address }}</span></template>
      <template #placed="{ row }">
        <b>{{ row.placed }}/{{ row.quota }}</b><br />
        <span class="text-muted">{{ row.remaining ? t('còn {count} chỗ', { count: row.remaining }) : t('đã đủ') }}</span>
      </template>
      <template #status="{ row }"><StatusPill kind="reception" :value="row.status" /></template>
      <template #actions="{ row }">
        <div class="flex justify-end gap-1.5">
          <template v-if="isWorking">
            <BaseButton icon="confirm" v-if="row.status !== 'CONFIRMED'" size="sm" variant="light" :disabled="confirm.pending" @click="confirm.execute(row)">{{ t('Đồng ý') }}</BaseButton>
            <BaseButton icon="refuse" v-if="row.status !== 'DECLINED' && row.placed === 0" size="sm" variant="dangerLight" @click="decline(row)">{{ t('Từ chối') }}</BaseButton>
          </template>
          <BaseButton icon="edit" size="sm" variant="light" @click="editing = row">{{ t('Sửa chỉ tiêu') }}</BaseButton>
          <BaseButton icon="detach" v-if="row.placed === 0" size="sm" variant="dangerLight" @click="remove(row)">{{ t('Gỡ khỏi đợt') }}</BaseButton>
        </div>
      </template>
    </DataTable>
  </BasePanel>
  <PlanSchoolForm v-if="editing !== undefined" :plan="plan" :school="editing" @close="editing = undefined" />
</template>
