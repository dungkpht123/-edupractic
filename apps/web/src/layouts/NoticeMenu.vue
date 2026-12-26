<script setup lang="ts">
import { Bell } from '@lucide/vue';
import { onMounted } from 'vue';
import { RouterLink } from 'vue-router';
import { api } from '@/api/client';
import type { InboxRow, Paged } from '@/api/types';
import LoadState from '@/components/LoadState.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { formatDateTime } from '@/lib/format';
import { t } from '@/lib/i18n';
import MenuFlyout from './MenuFlyout.vue';

/** The newest notifications inside the user menu. A click opens that one in the mailbox. */
defineProps<{ unread: number }>();
const { data, error, refetch } = useApiQuery<Paged<InboxRow>>('/notifications/inbox', { page: 1, pageSize: 5 });
const expanded = defineModel<boolean>({ required: true });
onMounted(() => void refetch());
</script>

<template>
  <MenuFlyout v-model="expanded" :icon="Bell" :label="t('Thông báo')" wide>
    <template #value>
      <span v-if="unread" class="rounded-[20px] bg-accent-soft px-2 py-0.5 text-xs font-extrabold text-accent-ink">+{{ unread > 99 ? '99' : unread }}<span class="sr-only"> {{ t('chưa đọc') }}</span></span>
    </template>
    <LoadState v-if="!data" :error="error" />
    <p v-else-if="data.data.length === 0" class="px-3 py-2 text-sm text-muted">{{ t('Không có thông báo nào.') }}</p>
    <div v-else class="max-h-[min(360px,55vh)] overflow-y-auto">
      <RouterLink
        v-for="row in data.data"
        :key="row.id"
        :to="row.page ? { name: row.page, query: row.query } : { name: 'notifications', query: { open: row.id } }"
        class="flex items-start gap-2.5 rounded-lg px-3 py-2 hover:bg-canvas"
        @click="!row.readAt && api.post(`/notifications/${row.id}/read`)"
      >
        <span class="mt-[6px] size-2 shrink-0 rounded-full" :class="row.readAt ? 'bg-field' : 'bg-accent'" aria-hidden="true" />
        <span class="min-w-0 flex-1">
          <span class="block truncate text-sm" :class="{ 'font-bold': !row.readAt }">{{ row.title }}<span v-if="!row.readAt" class="sr-only"> ({{ t('chưa đọc') }})</span></span>
          <span class="block truncate text-xs text-muted">{{ row.content }}</span>
          <span class="block text-xs text-muted">{{ formatDateTime(row.sentAt) }}</span>
        </span>
      </RouterLink>
    </div>
    <RouterLink :to="{ name: 'notifications' }" class="mt-1.5 block rounded-lg px-3 py-2 text-center text-sm font-semibold text-brand-ink hover:bg-canvas">{{ t('Xem tất cả thông báo') }}</RouterLink>
  </MenuFlyout>
</template>
