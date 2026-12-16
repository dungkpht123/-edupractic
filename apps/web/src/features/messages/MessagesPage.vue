<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { EVERYTHING } from '@/api/client';
import type { Paged, ThreadRow } from '@/api/types';
import BasePanel from '@/components/BasePanel.vue';
import EmptyState from '@/components/EmptyState.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import LoadState from '@/components/LoadState.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { formatDateTime } from '@/lib/format';
import { t } from '@/lib/i18n';
import { pageNamed } from '@/router/navigation';
import { useSessionStore } from '@/stores/session';
import ThreadPanel from './ThreadPanel.vue';

const REFRESH_MS = 20_000;
const session = useSessionStore();
const route = useRoute();
const router = useRouter();
const { plan, planPath } = useCurrentPlan();
const search = ref('');
const kind = ref('');
const { data, error } = useApiQuery<Paged<ThreadRow>>(planPath('/threads'), () => ({ search: search.value, kind: kind.value, pageSize: EVERYTHING }), REFRESH_MS);

const isStudent = computed(() => session.role === 'STUDENT');
// A student has one thread, so it opens by itself.
const opened = computed(() => (typeof route.query.thread === 'string' ? route.query.thread : isStudent.value ? data.value?.data[0]?.id : undefined));
const open = (id?: string) => router.replace({ query: id ? { thread: id } : {} });
</script>

<template>
  <div class="grid items-start gap-x-4" :class="{ 'desktop:grid-cols-[360px_minmax(0,1fr)]': !isStudent }">
    <BasePanel v-if="!isStudent || !opened" :title="t('Trao đổi')" :description="t(pageNamed('messages').description)" :class="{ 'max-desktop:hidden': opened }">
      <ListToolbar v-if="!isStudent" :search="search" :filtering="!!kind" placeholder="Tìm sinh viên hoặc nhóm..." @search="search = $event" @clear="search = kind = ''">
        <FilterSelect label="Tất cả cuộc trao đổi" :options="[{ value: 'GROUP', label: t('Giữa người hướng dẫn') }, { value: 'STUDENT', label: t('Với sinh viên') }]" :model-value="kind" @update:model-value="kind = $event" />
      </ListToolbar>
      <LoadState v-if="!data" :error="error" />
      <EmptyState v-else-if="data.data.length === 0">{{ isStudent ? t('Bạn chưa được xếp nhóm nên chưa có người để trao đổi.') : t('Không có cuộc trao đổi nào phù hợp.') }}</EmptyState>
      <ul v-else class="-mx-2 max-h-[65vh] overflow-y-auto">
        <li v-for="thread in data.data" :key="thread.id" class="border-b border-row last:border-0">
          <button
            type="button"
            class="flex w-full items-start gap-2.5 rounded-lg px-2 py-3 text-left hover:bg-hover"
            :class="{ 'bg-brand-soft': thread.id === opened }"
            :aria-current="thread.id === opened"
            @click="open(thread.id)"
          >
            <span class="min-w-0 flex-1">
              <b class="block text-base">{{ thread.title }}<span v-if="thread.kind === 'GROUP'" class="font-normal text-muted"> · {{ t('Giữa người hướng dẫn') }}</span></b>
              <span class="block truncate text-xs text-muted">{{ thread.subtitle }}</span>
              <span v-if="thread.lastMessage" class="mt-1 block truncate text-sm" :class="{ 'font-bold': thread.unread }">{{ thread.lastMessage }}</span>
              <span v-if="thread.lastAt" class="mt-0.5 block text-xs text-muted">{{ formatDateTime(thread.lastAt) }}</span>
            </span>
            <span v-if="thread.unread" class="rounded-[20px] bg-accent-soft px-2 py-0.5 text-xs font-extrabold text-accent-ink">{{ thread.unread }}<span class="sr-only"> {{ t('chưa đọc') }}</span></span>
          </button>
        </li>
      </ul>
    </BasePanel>
    <ThreadPanel v-if="opened" :key="`${plan?.id}:${opened}`" :thread-id="opened" :can-close="!isStudent" @close="open()" />
    <BasePanel v-else-if="!isStudent" class="max-desktop:hidden"><EmptyState>{{ t('Chọn một cuộc trao đổi để đọc và trả lời.') }}</EmptyState></BasePanel>
  </div>
</template>
