<script setup lang="ts">
import { Plus } from '@lucide/vue';
import { ref } from 'vue';
import { api } from '@/api/client';
import type { NotificationRow, Paged } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import ExportButton from '@/components/ExportButton.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import StatusPill from '@/components/StatusPill.vue';
import { ask } from '@/composables/confirm';
import { useApiQuery } from '@/composables/useApiQuery';
import { useListQuery } from '@/composables/useListQuery';
import { useSelection } from '@/composables/useSelection';
import { formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { optionsOf } from '@/lib/labels';
import NotificationForm from './NotificationForm.vue';
import RecipientsModal from './RecipientsModal.vue';

const list = useListQuery(['status']);
const picked = useSelection(() => `${list.search.value}|${list.sort.value}|${list.dir.value}|${JSON.stringify(list.filters.value)}`);
const { data, error } = useApiQuery<Paged<NotificationRow>>('/notifications', list.params);
const columns: Column[] = [
  { key: 'code', label: 'Mã', nowrap: true }, { key: 'title', label: 'Nội dung' }, { key: 'audience', label: 'Đối tượng nhận' }, { key: 'createdAt', label: 'Ngày tạo', nowrap: true },
  { key: 'status', label: 'Trạng thái' }, { key: 'actions', label: 'Thao tác', align: 'right' },
];
/** undefined: closed. null: a new notification. */
const editing = ref<NotificationRow | null>();
const viewing = ref<NotificationRow>();

const send = (row: NotificationRow) =>
  ask({
    title: t('Gửi thông báo'), message: t('Gửi "{title}" tới {count} người? Thông báo đã gửi không thu hồi được.', { title: row.title, count: row.recipientCount }),
    confirmLabel: t('Gửi'), success: 'Đã gửi thông báo.', run: () => api.post(`/notifications/${row.id}/send`),
  });
const remove = (row: NotificationRow) =>
  ask({
    title: t('Xóa bản nháp'), message: t('Xóa bản nháp "{title}"?', { title: row.title }), confirmLabel: t('Xóa'), danger: true, success: 'Đã xóa bản nháp.',
    run: () => api.delete(`/notifications/${row.id}`),
  });
</script>

<template>
  <BasePanel :title="t('Thông báo đã soạn')" :description="t('Gửi theo vai trò, theo đợt hoặc theo nhóm. Danh sách người nhận được chốt lúc gửi.')">
    <template #actions><BaseButton @click="editing = null"><Plus :size="15" /><span>{{ t('Soạn thông báo') }}</span></BaseButton></template>
    <ListToolbar :search="list.search.value" @search="list.set({ search: $event })" @clear="list.clear()">
      <FilterSelect label="Tất cả trạng thái" :options="optionsOf('notification')" :model-value="list.filters.value.status" @update:model-value="list.set({ status: $event })" />
      <ExportButton path="/notifications/export" :query="list.params.value" :selection="picked" :total="data?.meta.total" />
    </ListToolbar>
    <DataTable :columns="columns" :data="data" :error="error" :row-key="(row) => row.id" :min-width="820" empty="Chưa có thông báo nào." selectable :is-selected="picked.has" @toggle="picked.toggle" @toggle-page="picked.togglePage" @page="list.setPage" @page-size="list.setPageSize" @sort="list.setSort" :sort="list.sort.value" :dir="list.dir.value">
      <template #title="{ row }"><b>{{ row.title }}</b><span class="mt-0.5 block max-w-[46ch] text-muted">{{ row.content }}</span></template>
      <template #createdAt="{ row }">{{ formatDate(row.createdAt) }}</template>
      <template #status="{ row }">
        <StatusPill kind="notification" :value="row.status" />
        <button v-if="row.status === 'SENT'" type="button" class="link mt-1.5 block text-xs" @click="viewing = row">{{ t('{read}/{count} đã đọc', { read: row.readCount, count: row.recipientCount }) }}</button>
      </template>
      <template #actions="{ row }">
        <div v-if="row.status === 'DRAFT'" class="flex justify-end gap-1.5">
          <BaseButton size="sm" @click="send(row)">{{ t('Gửi') }}</BaseButton>
          <BaseButton size="sm" variant="light" @click="editing = row">{{ t('Sửa') }}</BaseButton>
          <BaseButton size="sm" variant="gray" @click="remove(row)">{{ t('Xóa') }}</BaseButton>
        </div>
      </template>
    </DataTable>
  </BasePanel>
  <NotificationForm v-if="editing !== undefined" :notification="editing" @close="editing = undefined" />
  <RecipientsModal v-if="viewing" :notification="viewing" @close="viewing = undefined" />
</template>
