<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { downloadFile } from '@/api/client';
import type { EvidenceItem, Items } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import EmptyState from '@/components/EmptyState.vue';
import LoadState from '@/components/LoadState.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { formatDateTime } from '@/lib/format';
import { t } from '@/lib/i18n';
import { supervisorLabel } from '@/lib/labels';
import EvidenceModal from './EvidenceModal.vue';

const props = defineProps<{ enrollmentId: string }>();
const route = useRoute();
const router = useRouter();
const { data, error } = useApiQuery<Items<EvidenceItem>>(() => `/enrollments/${props.enrollmentId}/submissions`);
const opened = ref<string | null>(typeof route.query.item === 'string' ? route.query.item : null);
watch(() => route.query.item, (value) => { if (typeof value === 'string') opened.value = value; });
function close() {
  opened.value = null;
  if (typeof route.query.item !== 'string') return;
  const query = { ...route.query };
  delete query.item;
  void router.replace({ query });
}
const commentOf = (item: EvidenceItem) => {
  const current = item.attempts.find((attempt) => attempt.status !== 'RECALLED');
  return current?.status === 'NEEDS_REVISION' ? current.reviewComment : null;
};

const template = useAction((file: EvidenceItem['templates'][number]) => downloadFile(`/documents/${file.id}/download`, file.originalName));
const confirmed = computed(() => data.value?.data.filter((item) => item.current === 'CONFIRMED').length ?? 0);
const isOverdue = (item: EvidenceItem) => item.canSubmit && item.dueAt < new Date().toISOString();
const actionLabel = (item: EvidenceItem) =>
  item.canReview ? t('Duyệt') : item.canSubmit ? (item.current === 'NEEDS_REVISION' ? t('Nộp lại') : t('Nộp')) : t('Xem');
</script>

<template>
  <BasePanel :title="t('Hồ sơ và minh chứng')" :description="data?.data.length ? t('Đã xác nhận {done}/{total} hạng mục.', { done: confirmed, total: data.data.length }) : undefined">
    <LoadState v-if="!data" :error="error" />
    <EmptyState v-else-if="data.data.length === 0">{{ t('Đợt này không yêu cầu nộp hồ sơ.') }}</EmptyState>
    <ul v-else>
      <li v-for="item in data.data" :key="item.id" class="flex flex-wrap items-center gap-x-4 gap-y-2.5 border-b border-row py-3.5 last:border-0">
        <div class="min-w-[220px] flex-1">
          <b class="text-base">{{ item.title }}</b><span v-if="!item.isMandatory" class="text-sm text-muted"> ({{ t('không bắt buộc') }})</span>
          <p v-if="item.description" class="mt-1 text-sm leading-normal text-muted">{{ item.description }}</p>
          <p class="mt-1 text-sm leading-normal" :class="isOverdue(item) ? 'font-bold text-accent-ink' : 'text-muted'">
            {{ isOverdue(item) ? t('Đã quá hạn {date}', { date: formatDateTime(item.dueAt) }) : t('Hạn nộp {date}', { date: formatDateTime(item.dueAt) }) }}
            · {{ t('{who} duyệt', { who: supervisorLabel(item.reviewerKind) }) }}
          </p>
          <p v-if="item.templates.length" class="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm">
            <button v-for="file in item.templates" :key="file.id" type="button" class="link" :disabled="template.pending" @click="template.execute(file)">{{ t('Tải mẫu: {title}', { title: file.title }) }}</button>
          </p>
          <p v-if="item.blockedReason" class="mt-1 text-sm font-semibold text-accent-ink">{{ item.blockedReason }}</p>
          <p v-else-if="commentOf(item)" class="mt-1 text-sm leading-normal text-ink">{{ t('Góp ý: {comment}', { comment: commentOf(item)! }) }}</p>
        </div>
        <StatusPill kind="evidence" :value="item.current" />
        <BaseButton :icon="item.canReview ? 'confirm' : item.canSubmit ? 'send' : 'view'" size="sm" :variant="item.canReview || item.canSubmit ? 'primary' : 'light'" :aria-label="`${actionLabel(item)}: ${item.title}`" @click="opened = item.id">
          {{ actionLabel(item) }}
        </BaseButton>
      </li>
    </ul>
  </BasePanel>
  <EvidenceModal v-if="opened" :enrollment-id="enrollmentId" :requirement-id="opened" @close="close" />
</template>
