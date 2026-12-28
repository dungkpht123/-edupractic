<script setup lang="ts">
import { computed, ref } from 'vue';
import { api } from '@/api/client';
import type { Items, PlanRow, Requirement } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import RowActions from '@/components/RowActions.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import { ask } from '@/composables/confirm';
import { useApiQuery } from '@/composables/useApiQuery';
import { formatDateTime } from '@/lib/format';
import { t } from '@/lib/i18n';
import { supervisorLabel } from '@/lib/labels';
import { useSessionStore } from '@/stores/session';
import RequirementForm from './RequirementForm.vue';

const props = defineProps<{ plan: PlanRow }>();
const session = useSessionStore();
const { data, error } = useApiQuery<Items<Requirement>>(`/plans/${props.plan.id}/requirements`);
const isDraft = computed(() => session.acts('MANAGER') && props.plan.status === 'DRAFT');
const canExtend = computed(() => session.acts('MANAGER') && ['APPROVED', 'PUBLISHED'].includes(props.plan.status));
const columns = computed<Column[]>(() => [
  { key: 'title', label: 'Hạng mục' }, { key: 'dueAt', label: 'Hạn nộp', nowrap: true }, { key: 'isMandatory', label: 'Yêu cầu' }, { key: 'reviewerKind', label: 'Người duyệt' },
  ...(isDraft.value || canExtend.value ? [{ key: 'actions', label: 'Thao tác', align: 'center' } as const] : []),
]);
/** undefined: closed. null: a new requirement. */
const editing = ref<Requirement | null>();
const remove = (row: Requirement) =>
  ask({
    title: t('Xóa hạng mục'), message: t('Xóa hạng mục {title}?', { title: row.title }), confirmLabel: t('Xóa'), danger: true, success: 'Đã xóa hạng mục.',
    run: () => api.delete(`/requirements/${row.id}`),
  });
</script>

<template>
  <BasePanel :title="t('Hạng mục hồ sơ sinh viên phải nộp')" :description="t('Thiếu hạng mục bắt buộc chưa được xác nhận thì sinh viên không hoàn thành đợt kiến tập.')">
    <template v-if="isDraft" #actions><BaseButton icon="add" @click="editing = null">{{ t('Thêm hạng mục') }}</BaseButton></template>
    <DataTable :columns="columns" :data="data" :error="error" :row-key="(row) => row.id" empty="Chưa có hạng mục nào.">
      <template #title="{ row }"><b>{{ row.title }}</b><br /><span class="text-muted">{{ row.description }}</span></template>
      <template #dueAt="{ row }">{{ formatDateTime(row.dueAt) }}</template>
      <template #isMandatory="{ row }">{{ row.isMandatory ? t('Bắt buộc') : t('Tự chọn') }}</template>
      <template #reviewerKind="{ row }">{{ supervisorLabel(row.reviewerKind) }}</template>
      <template #actions="{ row }">
        <RowActions :actions="[
          { label: isDraft ? t('Sửa') : t('Gia hạn'), icon: isDraft ? 'edit' : 'extend', run: () => (editing = row) },
          isDraft && { label: t('Xóa'), icon: 'delete', run: () => remove(row), isDanger: true },
        ]" />
      </template>
    </DataTable>
  </BasePanel>
  <RequirementForm v-if="editing !== undefined" :plan="plan" :requirement="editing" @close="editing = undefined" />
</template>
