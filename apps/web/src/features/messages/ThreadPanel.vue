<script setup lang="ts">
import { ChevronLeft } from '@lucide/vue';
import { nextTick, ref, useTemplateRef, watch } from 'vue';
import { api } from '@/api/client';
import type { Thread } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import EmptyState from '@/components/EmptyState.vue';
import FormError from '@/components/FormError.vue';
import LoadState from '@/components/LoadState.vue';
import { confirmDiscard, useLeaveGuard } from '@/composables/leave';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { useRecordPlan } from '@/composables/useCurrentPlan';
import { formatDateTime } from '@/lib/format';
import { t } from '@/lib/i18n';
import { roleShort } from '@/lib/labels';
import { queryClient } from '@/lib/queryClient';

const REFRESH_MS = 10_000;
const props = defineProps<{ threadId: string; canClose: boolean }>();
const emit = defineEmits<{ close: [] }>();

const { data: thread, error } = useApiQuery<Thread>(`/threads/${props.threadId}`, {}, REFRESH_MS);
useRecordPlan(() => thread.value?.planId);

const text = ref('');
const send = useAction(async () => {
  // Leaves the box at once, so the next message can be typed. It comes back when it could not be sent.
  const content = text.value;
  text.value = '';
  try {
    await api.post(`/threads/${props.threadId}/messages`, { content });
  } catch (cause) {
    text.value = text.value ? `${content}\n${text.value}` : content;
    throw cause;
  }
}, { inline: true });
useLeaveGuard(async () => {
  if (!text.value.trim()) return true;
  if (!(await confirmDiscard(t('Tin nhắn đang soạn chưa được gửi. Rời đi sẽ mất nội dung này.')))) return false;
  text.value = '';
  return true;
});

// Shows the newest message, and tells the server up to which one the reader has seen.
const box = useTemplateRef('box');
watch(() => thread.value?.data.at(-1), async (last, before) => {
  if (!last || last.id === before?.id) return;
  await nextTick();
  box.value?.scrollTo({ top: box.value.scrollHeight });
  if (last.isMine) return;
  // Failing to mark it only leaves the thread unread, so nobody has to hear about it.
  await api.post(`/threads/${props.threadId}/read`, { until: last.at }).catch(() => {});
  void queryClient.invalidateQueries({ predicate: ({ queryKey }) => String(queryKey[0]).endsWith('/threads') });
}, { immediate: true });
</script>

<template>
  <BasePanel :title="thread?.title">
    <template v-if="canClose" #actions><BaseButton size="sm" variant="gray" class="desktop:hidden" @click="emit('close')"><ChevronLeft :size="15" /><span>{{ t('Danh sách') }}</span></BaseButton></template>
    <LoadState v-if="!thread" :error="error" />
    <template v-else>
      <p class="mb-3 text-sm leading-relaxed text-muted">
        {{ thread.kind === 'GROUP'
          ? t('Giảng viên, giáo viên cơ sở của nhóm và cán bộ quản lý đọc được. Sinh viên không thấy cuộc trao đổi này.')
          : t('Sinh viên, giảng viên và giáo viên cơ sở của nhóm cùng đọc được. Cán bộ quản lý cũng xem được khi cần.') }}
      </p>
      <EmptyState v-if="thread.data.length === 0">{{ t('Chưa có tin nhắn nào.') }}</EmptyState>
      <ol v-else ref="box" class="grid max-h-[55vh] gap-3 overflow-y-auto rounded-xl bg-canvas p-3.5" :aria-label="t('Trao đổi')">
        <li v-for="message in thread.data" :key="message.id" class="flex" :class="{ 'justify-end': message.isMine }">
          <div class="max-w-[min(85%,62ch)] rounded-xl border px-3.5 py-2.5" :class="message.isMine ? 'border-transparent bg-brand-soft' : 'border-line bg-surface'">
            <p class="text-xs text-muted"><b class="text-ink">{{ message.isMine ? t('Bạn') : message.authorName }}</b> · {{ roleShort(message.authorRole) }} · {{ formatDateTime(message.at) }}</p>
            <p class="mt-1 text-base leading-relaxed break-words whitespace-pre-line">{{ message.content }}</p>
          </div>
        </li>
      </ol>
      <form v-if="thread.canWrite" class="mt-4 grid gap-2.5" @submit.prevent="send.execute()">
        <textarea v-model="text" class="input min-h-24" maxlength="4000" :placeholder="t('Viết tin nhắn...')" :aria-label="t('Viết tin nhắn...')" @keydown.ctrl.enter="text.trim() && send.execute()" />
        <FormError :message="send.error" />
        <div class="flex justify-end"><BaseButton icon="send" type="submit" :disabled="!text.trim()" :pending="send.pending">{{ t('Gửi') }}</BaseButton></div>
      </form>
      <p v-else class="mt-4 text-sm text-muted">{{ t('Cuộc trao đổi này đã đóng nên chỉ còn để xem.') }}</p>
    </template>
  </BasePanel>
</template>
