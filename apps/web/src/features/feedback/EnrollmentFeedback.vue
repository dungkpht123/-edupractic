<script setup lang="ts">
import { computed, ref } from 'vue';
import type { FeedbackRow, Items } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import EmptyState from '@/components/EmptyState.vue';
import LoadState from '@/components/LoadState.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { formatDateTime } from '@/lib/format';
import { t } from '@/lib/i18n';
import { supervisorLabel } from '@/lib/labels';
import { useSessionStore } from '@/stores/session';
import FeedbackForm from './FeedbackForm.vue';

const props = defineProps<{ enrollment: { id: string; planId: string } }>();
const session = useSessionStore();
const isSupervisor = computed(() => session.role === 'LECTURER' || session.role === 'MENTOR');
const { data, error } = useApiQuery<Items<FeedbackRow>>(() => `/enrollments/${props.enrollment.id}/feedbacks`);
const writing = ref(false);
</script>

<template>
  <BasePanel :title="t('Nhận xét của người hướng dẫn')">
    <template v-if="isSupervisor" #actions><BaseButton variant="light" @click="writing = true">{{ t('Viết nhận xét') }}</BaseButton></template>
    <LoadState v-if="!data" :error="error" />
    <EmptyState v-else-if="data.data.length === 0">{{ t('Chưa có nhận xét nào.') }}</EmptyState>
    <ul v-else>
      <li v-for="item in data.data" :key="item.id" class="border-b border-row py-3.5 last:border-0">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <b class="text-base">{{ item.authorName }}</b>
          <span class="text-muted">{{ supervisorLabel(item.authorKind) }} · {{ formatDateTime(item.updatedAt) }}</span>
          <StatusPill v-if="item.status === 'DRAFT'" kind="feedback" :value="item.status" />
        </div>
        <p class="mt-1.5 max-w-[75ch] text-base leading-relaxed whitespace-pre-line">{{ item.content }}</p>
        <p v-if="item.activityTitle" class="mt-1 text-sm text-muted">{{ t('Về hoạt động: {title}', { title: item.activityTitle }) }}</p>
      </li>
    </ul>
  </BasePanel>
  <FeedbackForm v-if="writing" :plan-id="enrollment.planId" :enrollment-id="enrollment.id" @close="writing = false" />
</template>
