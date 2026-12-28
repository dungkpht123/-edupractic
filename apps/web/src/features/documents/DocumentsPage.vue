<script setup lang="ts">
import { FileText } from '@lucide/vue';
import { computed, ref } from 'vue';
import { api, downloadFile } from '@/api/client';
import type { DocumentRow, Paged } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import PlanSummary from '@/components/PlanSummary.vue';
import { ask } from '@/composables/confirm';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { useListQuery } from '@/composables/useListQuery';
import { formatDate, formatSize } from '@/lib/format';
import { t } from '@/lib/i18n';
import { documentCategoryLabel, documentCategoryOptions } from '@/lib/labels';
import { done, sumOf, total } from '@/lib/stats';
import { useSessionStore } from '@/stores/session';
import DocumentForm from './DocumentForm.vue';

const session = useSessionStore();
const { plan, planPath, isOpen } = useCurrentPlan();
const list = useListQuery(['category']);
const { data, error } = useApiQuery<Paged<DocumentRow>>(planPath('/documents'), list.params);
const stats = computed(() => {
  if (!data.value?.counts) return [];
  const { GUIDE = 0, ...forms } = data.value.counts;
  return [total('Tổng tài liệu', sumOf(data.value.counts)), done('Biểu mẫu', sumOf(forms)), done('Tài liệu hướng dẫn', GUIDE)];
});
const canUpload = computed(() =>
  session.acts('MANAGER') ? ['DRAFT', 'APPROVED', 'PUBLISHED'].includes(plan.value?.status ?? '') : session.acts('LECTURER', 'MENTOR') && isOpen.value);
const columns: Column[] = [
  { key: 'title', label: 'Tên tài liệu', sort: true }, { key: 'category', label: 'Loại' }, { key: 'groupName', label: 'Dành cho' }, { key: 'uploadedAt', label: 'Người tải lên', sort: true },
  { key: 'actions', label: 'Thao tác', align: 'right' },
];
const uploading = ref(false);
const download = useAction((row: DocumentRow) => downloadFile(`/documents/${row.id}/download`, row.originalName));
const remove = (row: DocumentRow) =>
  ask({
    title: t('Xóa tài liệu'), message: t('Xóa {title}? Người khác sẽ không tải được tệp này nữa.', { title: row.title }), confirmLabel: t('Xóa'), danger: true,
    success: 'Đã xóa tài liệu.', run: () => api.delete(`/documents/${row.id}`),
  });
</script>

<template>
  <PlanSummary :stats="stats" />
  <ListToolbar :search="list.search.value" :filtering="list.filtering.value" @search="list.set({ search: $event })" @clear="list.clear()">
    <FilterSelect label="Tất cả các loại" :options="documentCategoryOptions()" :model-value="list.filters.value.category" @update:model-value="list.set({ category: $event })" />
    <template v-if="canUpload" #actions><BaseButton icon="upload" @click="uploading = true">{{ t('Tải lên') }}</BaseButton></template>
  </ListToolbar>
  <DataTable panel :columns="columns" :data="data" :error="error" :row-key="(row) => row.id" :min-width="820" empty="Chưa có tài liệu nào." @page="list.setPage" @page-size="list.setPageSize" @sort="list.setSort" :sort="list.sort.value" :dir="list.dir.value">
    <template #title="{ row }">
      <b>{{ row.title }}</b>
      <span v-if="row.description" class="mt-1 block max-w-[60ch] whitespace-pre-line">{{ row.description }}</span>
      <button type="button" class="link mt-1.5 flex items-center gap-1.5 text-sm" :disabled="download.pending" @click="download.execute(row)">
        <FileText :size="15" class="shrink-0" aria-hidden="true" /><span class="break-all">{{ row.originalName }}</span><span class="shrink-0 font-normal text-muted">{{ formatSize(row.sizeBytes) }}</span>
      </button>
    </template>
    <template #category="{ row }">
      {{ documentCategoryLabel(row.category) }}
      <span v-if="row.requirementTitle" class="mt-1 block text-xs text-muted">{{ t('Mẫu của: {title}', { title: row.requirementTitle }) }}</span>
    </template>
    <template #groupName="{ row }">{{ row.groupName ?? t('Cả đợt') }}</template>
    <template #uploadedAt="{ row }">{{ row.uploadedBy }}<br /><span class="text-muted">{{ formatDate(row.uploadedAt) }}</span></template>
    <template #actions="{ row }">
      <div class="flex justify-end gap-1.5">
        <BaseButton icon="download" size="sm" variant="light" :disabled="download.pending" @click="download.execute(row)">{{ t('Tải xuống') }}</BaseButton>
        <BaseButton icon="delete" v-if="row.canRemove && canUpload" size="sm" variant="dangerLight" @click="remove(row)">{{ t('Xóa') }}</BaseButton>
      </div>
    </template>
  </DataTable>
  <DocumentForm v-if="uploading && plan" :plan-id="plan.id" @close="uploading = false" />
</template>
