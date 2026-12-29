<script setup lang="ts">
import { FileText, Link2 } from '@lucide/vue';
import { downloadFile } from '@/api/client';
import type { HomeworkAttempt, SubmissionFile } from '@/api/types';
import FormError from '@/components/FormError.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useAction } from '@/composables/useAction';
import { formatDateTime, formatSize } from '@/lib/format';
import { t } from '@/lib/i18n';

/** Everything one student handed in for one piece of homework, newest first. */
defineProps<{ attempts: HomeworkAttempt[] }>();
const download = useAction((file: SubmissionFile) => downloadFile(`/homework-files/${file.id}/download`, file.originalName), { inline: true });
const chip = 'flex max-w-full items-center gap-2 rounded-control border border-line bg-surface px-3 py-2 text-left text-sm hover:border-hover-line hover:bg-hover';
</script>

<template>
  <div>
    <ol class="grid gap-2.5">
      <li v-for="attempt in attempts" :key="attempt.id" class="rounded-xl border border-line bg-surface p-3.5 text-sm leading-relaxed">
        <div class="flex flex-wrap items-center gap-2">
          <b>{{ t('Lần {number}', { number: attempt.attemptNo }) }}</b><span class="text-muted">{{ formatDateTime(attempt.submittedAt) }}</span>
          <StatusPill kind="homework" :value="attempt.status" />
          <span v-if="attempt.isLate" class="text-xs font-bold text-accent-ink">{{ t('Nộp trễ') }}</span>
        </div>
        <div class="mt-2.5 flex flex-wrap gap-2">
          <a v-if="attempt.linkUrl" :href="attempt.linkUrl" target="_blank" rel="noopener noreferrer" :class="chip">
            <Link2 :size="16" class="shrink-0 text-brand-ink" aria-hidden="true" /><span class="line-clamp-2 break-all">{{ attempt.linkUrl }}</span>
          </a>
          <button v-for="file in attempt.files" :key="file.id" type="button" :class="chip" :disabled="download.pending" @click="download.execute(file)">
            <FileText :size="16" class="shrink-0 text-brand-ink" aria-hidden="true" /><span class="break-all">{{ file.originalName }}</span><span class="shrink-0 text-muted">{{ formatSize(file.sizeBytes) }}</span>
          </button>
        </div>
        <p v-if="attempt.note" class="mt-2.5 whitespace-pre-line">{{ t('Ghi chú của sinh viên: {note}', { note: attempt.note }) }}</p>
        <p v-if="attempt.reviewedBy" class="mt-2.5 whitespace-pre-line">
          <b>{{ attempt.reviewedBy }}</b><span class="text-muted"> · {{ formatDateTime(attempt.reviewedAt) }}</span><template v-if="attempt.reviewComment"><br />{{ attempt.reviewComment }}</template>
        </p>
      </li>
    </ol>
    <FormError :message="download.error" />
  </div>
</template>
