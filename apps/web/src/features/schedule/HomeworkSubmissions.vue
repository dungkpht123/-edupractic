<script setup lang="ts">
import { reactive } from 'vue';
import { api } from '@/api/client';
import type { HomeworkStudentRow, Items } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import EmptyState from '@/components/EmptyState.vue';
import FormError from '@/components/FormError.vue';
import LoadState from '@/components/LoadState.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { t } from '@/lib/i18n';
import HomeworkAttempts from './HomeworkAttempts.vue';

/** What the group handed in for one piece of homework, and the review of it. */
const props = defineProps<{ homeworkId: string }>();
const { data, error } = useApiQuery<Items<HomeworkStudentRow>>(() => `/homework/${props.homeworkId}/submissions`);
const comments = reactive<Record<string, string>>({});
const waiting = (row: HomeworkStudentRow) => row.attempts.find((attempt) => attempt.status === 'SUBMITTED')!;
const done = (_: unknown, row: HomeworkStudentRow) => { delete comments[row.enrollmentId]; };
const pass = useAction((row: HomeworkStudentRow) => api.post(`/homework-submissions/${waiting(row).id}/confirm`, { comment: comments[row.enrollmentId] ?? '' }), { inline: true, success: 'Đã ghi nhận bài đạt.', done });
const revise = useAction((row: HomeworkStudentRow) => api.post(`/homework-submissions/${waiting(row).id}/request-revision`, { reason: comments[row.enrollmentId] }), { inline: true, success: 'Đã yêu cầu sinh viên sửa bài.', done });
</script>

<template>
  <LoadState v-if="!data" :error="error" />
  <EmptyState v-else-if="data.data.length === 0">{{ t('Nhóm chưa có sinh viên nào.') }}</EmptyState>
  <ul v-else class="mt-3">
    <li v-for="row in data.data" :key="row.enrollmentId" class="border-t border-row py-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div><b class="block text-base">{{ row.fullName }}</b><span class="text-xs text-muted">{{ row.studentCode }}<template v-if="row.hasLeft"> · {{ t('Đã chuyển nhóm sau khi nộp') }}</template></span></div>
        <StatusPill kind="homework" :value="row.status" />
      </div>
      <HomeworkAttempts v-if="row.attempts.length" :attempts="row.attempts" class="mt-2.5" />
      <div v-if="row.canReview" class="mt-2.5 flex flex-wrap items-start gap-2">
        <textarea v-model="comments[row.enrollmentId]" class="input min-h-10! min-w-[220px] flex-1" rows="1" maxlength="1000" :placeholder="row.hasLeft ? t('Nhận xét') : t('Nhận xét, bắt buộc khi yêu cầu sửa')" :aria-label="t('Nhận xét cho {name}', { name: row.fullName })" />
        <BaseButton v-if="!row.hasLeft" icon="sendBack" variant="light" :disabled="!comments[row.enrollmentId]?.trim() || pass.pending || revise.pending" @click="revise.execute(row)">{{ t('Yêu cầu sửa') }}</BaseButton>
        <BaseButton icon="confirm" :disabled="pass.pending || revise.pending" @click="pass.execute(row)">{{ t('Đạt') }}</BaseButton>
      </div>
    </li>
  </ul>
  <FormError :message="pass.error || revise.error" />
</template>
