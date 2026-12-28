<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '@/api/client';
import type { InboxRow, Paged } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import EmptyState from '@/components/EmptyState.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import LoadState from '@/components/LoadState.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { useListQuery } from '@/composables/useListQuery';
import { formatDateTime } from '@/lib/format';
import { t } from '@/lib/i18n';

const list = useListQuery(['status']);
const { data, error } = useApiQuery<Paged<InboxRow>>('/notifications/inbox', list.params);
const lastPage = computed(() => (data.value ? Math.max(1, Math.ceil(data.value.meta.total / data.value.meta.pageSize)) : 1));
const opened = ref<string>();

const markRead = useAction((id: string) => api.post(`/notifications/${id}/read`));
// The user menu links here with ?open=<id>. The id then leaves the URL, so the same link works again.
// It waits for the list: a first load that is still running would come back with the message unread.
const route = useRoute();
const router = useRouter();
watch([() => route.query.open, data], ([id, loaded]) => {
  if (typeof id !== 'string' || !loaded) return;
  const row = loaded.data.find((item) => item.id === id);
  void markRead.execute(id);
  const { open: _, ...query } = route.query;
  if (row?.page) {
    void router.push({ name: row.page, query: row.query });
    return;
  }
  opened.value = id;
  void router.replace({ query });
}, { immediate: true });
const markAll = useAction(() => api.post('/notifications/read-all'), { success: 'Đã đánh dấu tất cả là đã đọc.' });
const chosen = ref<string[]>([]);
function toggleChosen(id: string) {
  chosen.value = chosen.value.includes(id) ? chosen.value.filter((item) => item !== id) : [...chosen.value, id];
}
const markChosen = useAction(() => api.post('/notifications/read-selected', { ids: chosen.value }), {
  success: () => t('Đã đánh dấu {count} thông báo là đã đọc.', { count: chosen.value.length }),
  done: () => (chosen.value = []),
});
function toggle(row: InboxRow) {
  if (!row.readAt) void markRead.execute(row.id);
  if (row.page) {
    void router.push({ name: row.page, query: row.query });
    return;
  }
  opened.value = opened.value === row.id ? undefined : row.id;
}
</script>

<template>
  <ListToolbar :search="list.search.value" :filtering="list.filtering.value" @search="list.set({ search: $event })" @clear="list.clear()">
    <FilterSelect label="Tất cả thông báo" :options="[{ value: 'UNREAD', label: t('Chưa đọc') }]" :model-value="list.filters.value.status" @update:model-value="list.set({ status: $event })" />
    <template #actions>
      <BaseButton icon="readAll" variant="light" :disabled="chosen.length === 0" :pending="markChosen.pending" @click="markChosen.execute()">{{ t('Đánh dấu đã đọc các tin đã chọn') }}</BaseButton>
      <BaseButton icon="readAll" variant="light" :pending="markAll.pending" @click="markAll.execute()">{{ t('Đánh dấu đã đọc tất cả') }}</BaseButton>
    </template>
  </ListToolbar>
  <BasePanel>
    <LoadState v-if="!data" :error="error" />
    <EmptyState v-else-if="data.data.length === 0">{{ t('Không có thông báo nào.') }}</EmptyState>
    <ul v-else>
      <li v-for="row in data.data" :key="row.id" class="border-b border-row last:border-0">
        <div class="flex items-start gap-2">
          <input type="checkbox" class="check mt-4" :checked="chosen.includes(row.id)" :aria-label="t('Chọn dòng {index}', { index: row.code })" @change="toggleChosen(row.id)" />
        <button type="button" class="flex w-full items-start gap-[13px] rounded-lg px-1.5 py-3.5 text-left hover:bg-hover" :aria-expanded="row.page ? undefined : opened === row.id" @click="toggle(row)">
          <span class="mt-[5px] size-[9px] shrink-0 rounded-full" :class="row.readAt ? 'bg-field' : 'bg-accent'" aria-hidden="true" />
          <span class="min-w-0 flex-1">
            <span class="block text-base leading-normal" :class="row.readAt ? '' : 'font-bold'">{{ row.title }}<span v-if="!row.readAt" class="sr-only"> ({{ t('chưa đọc') }})</span></span>
            <span class="mt-1 block text-xs text-muted">{{ formatDateTime(row.sentAt) }} · {{ row.sender }}</span>
            <span v-if="opened === row.id" class="mt-2.5 block max-w-[75ch] text-base leading-relaxed whitespace-pre-line">{{ row.content }}</span>
          </span>
        </button>
        </div>
      </li>
    </ul>
    <div v-if="lastPage > 1" class="mt-3 flex items-center justify-end gap-2 text-sm text-muted">
      <BaseButton variant="gray" size="sm" :disabled="list.page.value <= 1" :aria-label="t('Trang trước')" @click="list.setPage(list.page.value - 1)"><ChevronLeft :size="16" /></BaseButton>
      <span>{{ t('Trang {page}/{last}', { page: list.page.value, last: lastPage }) }}</span>
      <BaseButton variant="gray" size="sm" :disabled="list.page.value >= lastPage" :aria-label="t('Trang sau')" @click="list.setPage(list.page.value + 1)"><ChevronRight :size="16" /></BaseButton>
    </div>
  </BasePanel>
</template>
