<script setup lang="ts">
import { computed, ref } from 'vue';
import { api } from '@/api/client';
import type { HomeworkRow } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import FormError from '@/components/FormError.vue';
import FormField from '@/components/FormField.vue';
import NoticeBox from '@/components/NoticeBox.vue';
import { useAction } from '@/composables/useAction';
import { t } from '@/lib/i18n';
import HomeworkAttempts from './HomeworkAttempts.vue';

/** The student's side of one piece of homework. */
const props = defineProps<{ homework: HomeworkRow }>();
const mine = computed(() => props.homework.mine!);
const isLate = computed(() => props.homework.dueAt < new Date().toISOString());
const waiting = computed(() => mine.value.attempts.find((attempt) => attempt.status === 'SUBMITTED'));

const link = ref('');
const note = ref('');
const files = ref<File[]>([]);
const handIn = useAction(
  () => {
    const form = new FormData();
    form.append('linkUrl', link.value);
    form.append('note', note.value);
    files.value.forEach((file) => form.append('files', file));
    return api.post(`/homework/${props.homework.id}/submissions`, form);
  },
  { inline: true, success: 'Đã nộp. Người hướng dẫn sẽ xem và phản hồi.', done: () => { link.value = ''; note.value = ''; files.value = []; } },
);
const recall = useAction(() => api.post(`/homework-submissions/${waiting.value!.id}/recall`), { inline: true, success: 'Đã thu hồi lần nộp.' });
</script>

<template>
  <HomeworkAttempts v-if="mine.attempts.length" :attempts="mine.attempts" class="mt-3" />
  <div v-if="waiting" class="mt-3"><BaseButton icon="sendBack" variant="light" size="sm" :pending="recall.pending" @click="recall.execute()">{{ t('Thu hồi lần nộp') }}</BaseButton></div>
  <p v-else-if="mine.blockedReason && mine.status !== 'CONFIRMED'" class="mt-3 text-sm text-muted">{{ mine.blockedReason }}</p>
  <form v-if="!mine.blockedReason" class="mt-3 grid gap-3.5 rounded-xl bg-canvas p-4" @submit.prevent="handIn.execute()">
    <NoticeBox v-if="isLate" class="my-0!">{{ t('Đã quá hạn nộp. Bạn vẫn nộp được, bài sẽ được ghi là nộp trễ.') }}</NoticeBox>
    <FormField label="Link bài làm" hint="Nên dùng link Google Drive và bật quyền xem cho người có link." :optional="files.length > 0">
      <input v-model="link" type="url" class="input" maxlength="1000" placeholder="https://drive.google.com/..." :required="files.length === 0" />
    </FormField>
    <FormField label="Tệp đính kèm" hint="PDF, DOCX, JPG hoặc PNG. Tối đa 5 tệp, mỗi tệp 10 MB. Máy chủ có thể không giữ tệp lâu dài." :optional="true">
      <input
        type="file"
        multiple
        accept=".pdf,.docx,.jpg,.jpeg,.png"
        class="input file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-brand-soft file:px-3 file:py-1.5 file:text-sm file:font-bold file:text-brand-ink"
        @change="files = [...(($event.target as HTMLInputElement).files ?? [])]"
      />
    </FormField>
    <FormField label="Ghi chú" optional><textarea v-model="note" class="input" maxlength="2000" /></FormField>
    <div><BaseButton icon="send" type="submit" :pending="handIn.pending">{{ mine.status === 'NEEDS_REVISION' ? t('Nộp lại') : t('Nộp bài') }}</BaseButton></div>
  </form>
  <FormError :message="handIn.error || recall.error" />
</template>
