<script setup lang="ts">
import { FileText } from '@lucide/vue';
import { computed, ref } from 'vue';
import { api, downloadFile } from '@/api/client';
import type { EvidenceItem, Items, SubmissionFile } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import NoticeBox from '@/components/NoticeBox.vue';
import BaseModal from '@/components/BaseModal.vue';
import EmptyState from '@/components/EmptyState.vue';
import FormError from '@/components/FormError.vue';
import FormField from '@/components/FormField.vue';
import LoadState from '@/components/LoadState.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { formatDateTime, formatSize } from '@/lib/format';
import { t } from '@/lib/i18n';
import { supervisorLabel } from '@/lib/labels';
import { useSessionStore } from '@/stores/session';

const props = defineProps<{ enrollmentId: string; requirementId: string; studentName?: string }>();
const emit = defineEmits<{ close: [] }>();
const session = useSessionStore();

const { data, error } = useApiQuery<Items<EvidenceItem>>(() => `/enrollments/${props.enrollmentId}/submissions`);
const item = computed(() => data.value?.data.find((r) => r.id === props.requirementId));
const isLate = computed(() => !!item.value?.canSubmit && item.value.dueAt < new Date().toISOString());
const latest = computed(() => item.value?.attempts.find((attempt) => attempt.status === 'SUBMITTED'));

// Student
const files = ref<File[]>([]);
const note = ref('');
const submit = useAction(
  () => {
    const form = new FormData();
    files.value.forEach((file) => form.append('files', file));
    form.append('note', note.value);
    return api.post(`/enrollments/${props.enrollmentId}/requirements/${props.requirementId}/submissions`, form);
  },
  { inline: true, success: 'Đã nộp. Người hướng dẫn sẽ xem và phản hồi.', done: () => emit('close') },
);
const recall = useAction(() => api.post(`/submissions/${latest.value!.id}/recall`), { inline: true, success: 'Đã thu hồi lần nộp.' });

// Supervisor
const comment = ref('');
const accept = useAction(() => api.post(`/submissions/${latest.value!.id}/confirm`, { comment: comment.value }), {
  inline: true, success: 'Đã xác nhận minh chứng.', done: () => emit('close'),
});
const revise = useAction(() => api.post(`/submissions/${latest.value!.id}/request-revision`, { reason: comment.value }), {
  inline: true, success: 'Đã yêu cầu bổ sung.', done: () => emit('close'),
});

const download = useAction((file: SubmissionFile) => downloadFile(`/submission-files/${file.id}/download`, file.originalName), { inline: true });
const template = useAction((file: EvidenceItem['templates'][number]) => downloadFile(`/documents/${file.id}/download`, file.originalName), { inline: true });
const message = computed(() => submit.error || recall.error || accept.error || revise.error || download.error || template.error);
</script>

<template>
  <BaseModal :title="item?.title ?? t('Minh chứng')" wide :keep-open="item?.canSubmit || item?.canReview" @close="emit('close')">
    <LoadState v-if="!data" :error="error" />
    <EmptyState v-else-if="!item">{{ t('Không tìm thấy hạng mục này. Có thể hạng mục đã bị xóa hoặc thuộc đợt khác.') }}</EmptyState>
    <template v-else>
      <p class="text-sm leading-relaxed text-muted">
        <template v-if="studentName"><b class="text-ink">{{ studentName }}</b> · </template>
        {{ t('Hạn nộp {date}', { date: formatDateTime(item.dueAt) }) }} · {{ t('{who} duyệt', { who: supervisorLabel(item.reviewerKind) }) }}
      </p>
      <p v-if="item.description" class="mt-1 text-base leading-relaxed">{{ item.description }}</p>
      <p v-if="item.templates.length" class="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm">
        <button v-for="file in item.templates" :key="file.id" type="button" class="link" :disabled="template.pending" @click="template.execute(file)">{{ t('Tải mẫu: {title}', { title: file.title }) }}</button>
      </p>
      <NoticeBox v-if="item.blockedReason">{{ item.blockedReason }}</NoticeBox>
      <NoticeBox v-else-if="isLate">{{ t('Đã quá hạn nộp. Bạn vẫn nộp được, bài sẽ được ghi là nộp trễ và giảng viên nhận thông báo.') }}</NoticeBox>

      <form v-if="item.canSubmit" class="mt-4 grid gap-3.5 rounded-xl bg-canvas p-4" @submit.prevent="submit.execute()">
        <FormField label="Tệp minh chứng" hint="PDF, DOCX, JPG hoặc PNG. Tối đa 5 tệp, mỗi tệp 10 MB.">
          <input
            type="file"
            multiple
            required
            accept=".pdf,.docx,.jpg,.jpeg,.png"
            class="input file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-brand-soft file:px-3 file:py-1.5 file:text-sm file:font-bold file:text-brand-ink"
            @change="files = [...(($event.target as HTMLInputElement).files ?? [])]"
          />
        </FormField>
        <FormField label="Ghi chú" optional><textarea v-model="note" class="input" maxlength="500" /></FormField>
        <div><BaseButton icon="send" type="submit" :pending="submit.pending">{{ item.current === 'NEEDS_REVISION' ? t('Nộp lại') : t('Nộp minh chứng') }}</BaseButton></div>
      </form>

      <h3 class="mt-5 mb-2 text-base font-bold">{{ t('Các lần nộp') }}</h3>
      <p v-if="item.attempts.length === 0" class="text-base text-muted">{{ t('Chưa nộp lần nào.') }}</p>
      <ol v-else class="grid gap-2.5">
        <li v-for="attempt in item.attempts" :key="attempt.id" class="rounded-xl border border-line p-3.5">
          <div class="flex flex-wrap items-center gap-2 text-sm">
            <b>{{ t('Lần {number}', { number: attempt.attemptNo }) }}</b><span class="text-muted">{{ formatDateTime(attempt.submittedAt) }}</span>
            <StatusPill kind="submission" :value="attempt.status" />
            <span v-if="attempt.isLate" class="text-xs font-bold text-accent-ink">{{ t('Nộp trễ') }}</span>
          </div>
          <ul class="mt-2.5 flex flex-wrap gap-2">
            <li v-for="file in attempt.files" :key="file.id">
              <button
                type="button"
                class="flex items-center gap-2 rounded-control border border-line px-3 py-2 text-left text-sm hover:border-hover-line hover:bg-hover"
                :disabled="download.pending"
                @click="download.execute(file)"
              >
                <FileText :size="16" class="shrink-0 text-brand-ink" aria-hidden="true" />
                <span class="break-all">{{ file.originalName }}</span><span class="shrink-0 text-muted">{{ formatSize(file.sizeBytes) }}</span>
              </button>
            </li>
          </ul>
          <p v-if="attempt.note" class="mt-2.5 text-sm leading-relaxed">{{ t('Ghi chú của sinh viên: {note}', { note: attempt.note }) }}</p>
          <p v-if="attempt.reviewedBy" class="mt-2.5 text-sm leading-relaxed">
            <b>{{ attempt.reviewedBy }}</b><span class="text-muted"> · {{ formatDateTime(attempt.reviewedAt) }}</span>
            <template v-if="attempt.reviewComment"><br />{{ attempt.reviewComment }}</template>
          </p>
        </li>
      </ol>

      <NoticeBox v-if="item.canReview && item.isClosed">{{ t('Hạng mục này đã đóng nhận bài nên chưa thể yêu cầu bổ sung. Giảng viên cần mở lại trước.') }}</NoticeBox>
      <FormField v-if="item.canReview" label="Nhận xét khi duyệt" hint="Bắt buộc khi yêu cầu bổ sung." class="mt-4"><textarea v-model="comment" class="input" maxlength="500" /></FormField>
      <FormError :message="message" />
    </template>
    <template #actions>
      <BaseButton icon="close" variant="gray" @click="emit('close')">{{ t('Đóng') }}</BaseButton>
      <BaseButton icon="sendBack" v-if="session.role === 'STUDENT' && latest && !item?.isClosed" variant="light" :pending="recall.pending" @click="recall.execute()">{{ t('Thu hồi lần nộp') }}</BaseButton>
      <template v-if="item?.canReview">
        <BaseButton icon="sendBack" variant="light" :disabled="!comment.trim() || item.isClosed || accept.pending" :pending="revise.pending" @click="revise.execute()">{{ t('Yêu cầu bổ sung') }}</BaseButton>
        <BaseButton icon="confirm" :disabled="revise.pending" :pending="accept.pending" @click="accept.execute()">{{ t('Xác nhận') }}</BaseButton>
      </template>
    </template>
  </BaseModal>
</template>
