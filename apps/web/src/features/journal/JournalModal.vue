<script setup lang="ts">
import { computed, ref } from 'vue';
import { api } from '@/api/client';
import type { JournalDetail, JournalRow } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BaseModal from '@/components/BaseModal.vue';
import DetailList from '@/components/DetailList.vue';
import FormError from '@/components/FormError.vue';
import FormField from '@/components/FormField.vue';
import LoadState from '@/components/LoadState.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { formatDateTime, formatWeek } from '@/lib/format';
import { t, type Label } from '@/lib/i18n';

/** One entry: to read, and to confirm (mentor), check (lecturer) or send back (both). */
const props = defineProps<{ entry: JournalRow }>();
const emit = defineEmits<{ close: [] }>();

const { data: detail, error } = useApiQuery<JournalDetail>(() => `/journal/${props.entry.id}`);
const comment = ref('');
const step = (path: string, body: () => object, success: Label) =>
  useAction(() => api.post(`/journal/${props.entry.id}/${path}`, body()), { inline: true, success, done: () => emit('close') });
const confirm = step('confirm', () => ({ comment: comment.value }), 'Đã xác nhận nhật ký.');
const check = step('check', () => ({ comment: comment.value }), 'Đã ghi nhận kiểm tra nhật ký.');
const giveBack = step('request-revision', () => ({ reason: comment.value }), 'Đã yêu cầu sinh viên sửa nhật ký.');
const canAct = computed(() => props.entry.canConfirm || props.entry.canCheck || props.entry.canReturn);
const busy = computed(() => confirm.pending || check.pending || giveBack.pending);
const reviews = computed(() => [
  { who: props.entry.reviewedBy, at: props.entry.reviewedAt, what: props.entry.status === 'CONFIRMED' ? t('Đã xác nhận') : t('Yêu cầu sửa'), comment: props.entry.reviewComment },
  { who: props.entry.checkedBy, at: props.entry.checkedAt, what: t('Giảng viên đã kiểm tra'), comment: props.entry.checkedComment },
].filter((review) => review.who));
</script>

<template>
  <BaseModal :title="`${t('Nhật ký kiến tập')} · ${formatWeek(entry)}`" wide :keep-open="canAct" @close="emit('close')">
    <p class="mb-4 flex flex-wrap items-center gap-2 text-sm text-muted">
      <b class="text-ink">{{ entry.studentCode }} – {{ entry.fullName }}</b><span>{{ entry.groupName }}</span><StatusPill kind="journal" :value="entry.status" />
    </p>
    <p class="mb-1 text-xs font-[750] text-muted">{{ t('Nội dung công việc') }}</p>
    <LoadState v-if="!detail" :error="error" />
    <!-- The API cleans this text before it is stored, see modules/journal/content.ts. -->
    <div v-else class="rich-text mb-4" v-html="detail.content" />
    <DetailList
      :items="[
        { label: 'Bài học, vướng mắc', value: entry.reflection, full: true },
        { label: 'Đã nộp', value: entry.submittedAt ? formatDateTime(entry.submittedAt) : null },
      ]"
    />
    <ul v-if="reviews.length" class="mt-4 grid gap-2.5">
      <li v-for="review in reviews" :key="review.what" class="rounded-xl border border-line p-3.5 text-sm leading-relaxed">
        <b>{{ review.who }}</b><span class="text-muted"> · {{ review.what }} · {{ formatDateTime(review.at) }}</span>
        <p v-if="review.comment" class="mt-1 text-base whitespace-pre-line">{{ review.comment }}</p>
      </li>
    </ul>
    <FormField v-if="canAct" label="Nhận xét" hint="Bắt buộc khi yêu cầu sửa." class="mt-4"><textarea v-model="comment" class="input" maxlength="1000" /></FormField>
    <FormError :message="confirm.error || check.error || giveBack.error" />
    <template #actions>
      <BaseButton icon="close" variant="gray" @click="emit('close')">{{ t('Đóng') }}</BaseButton>
      <BaseButton icon="sendBack" v-if="entry.canReturn" variant="light" :disabled="!comment.trim() || busy" :pending="giveBack.pending" @click="giveBack.execute()">{{ t('Yêu cầu sửa') }}</BaseButton>
      <BaseButton icon="confirm" v-if="entry.canConfirm" :disabled="busy" :pending="confirm.pending" @click="confirm.execute()">{{ t('Xác nhận') }}</BaseButton>
      <BaseButton icon="confirm" v-if="entry.canCheck" :disabled="busy" :pending="check.pending" @click="check.execute()">{{ t('Đã kiểm tra') }}</BaseButton>
    </template>
  </BaseModal>
</template>
