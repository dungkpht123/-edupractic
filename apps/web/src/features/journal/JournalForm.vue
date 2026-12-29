<script setup lang="ts">
import { computed, defineAsyncComponent, reactive, ref } from 'vue';
import { api } from '@/api/client';
import type { JournalDetail, JournalRow, PlanRow } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BaseModal from '@/components/BaseModal.vue';
import FormError from '@/components/FormError.vue';
import FormField from '@/components/FormField.vue';
import LoadState from '@/components/LoadState.vue';
import NoticeBox from '@/components/NoticeBox.vue';
import { useAction } from '@/composables/useAction';
import { dayOf, formatWeek, weeksBetween } from '@/lib/format';
import { t } from '@/lib/i18n';

const RichTextEditor = defineAsyncComponent(() => import('@/components/RichTextEditor.vue'));
const props = defineProps<{ plan: PlanRow; enrollmentId: string; entry: JournalRow | null }>();
const emit = defineEmits<{ close: [] }>();

const today = dayOf(new Date());
const latest = today < props.plan.endDate ? today : props.plan.endDate;
const weeks = weeksBetween(props.plan.startDate, latest);
// The dates of the plan may have changed since the entry was written.
const written = props.entry;
if (written && !weeks.some((one) => one.weekStart === written.weekStart)) weeks.push(written);
const form = reactive({ weekStart: props.entry?.weekStart ?? weeks[0]?.weekStart ?? '', content: '', reflection: props.entry?.reflection ?? '' });

// The list has no formatting, so the full text is read first. Never from the cache, which may hold an older text.
const isLoaded = ref(!props.entry);
const loadError = ref<unknown>();
if (props.entry) {
  api.get<JournalDetail>(`/journal/${props.entry.id}`).then(({ content }) => {
    form.content = content;
    isLoaded.value = true;
  }, (cause) => { loadError.value = cause; });
}

// Remembered, so that a retry after a failed hand-in does not create a second entry.
const entryId = ref(props.entry?.id);
const save = useAction(
  async (submit: boolean) => {
    if (entryId.value) await api.patch(`/journal/${entryId.value}`, form);
    else entryId.value = (await api.post<{ id: string }>(`/enrollments/${props.enrollmentId}/journal`, form)).id;
    if (submit) await api.post(`/journal/${entryId.value}/submit`);
  },
  { inline: true, success: (_, submit) => (submit ? t('Đã nộp nhật ký. Giáo viên cơ sở sẽ xác nhận.') : t('Đã lưu bản nháp.')), done: () => emit('close') },
);
const isReady = computed(() => !!form.weekStart && !!form.content.replace(/<[^>]*>|&nbsp;/g, '').trim());
</script>

<template>
  <BaseModal :title="entry ? t('Sửa nhật ký') : t('Viết nhật ký')" wide keep-open @close="emit('close')">
    <NoticeBox v-if="entry?.status === 'NEEDS_REVISION' && entry.reviewComment">{{ t('Góp ý: {comment}', { comment: entry.reviewComment }) }}</NoticeBox>
    <div class="grid gap-3.5">
      <FormField label="Tuần" hint="Mỗi tuần một nhật ký, từ thứ Hai đến Chủ nhật. Lưu nháp để ghi dần, nộp khi đã đủ nội dung của tuần.">
        <select v-model="form.weekStart" class="input" required><option v-for="one in weeks" :key="one.weekStart" :value="one.weekStart">{{ formatWeek(one) }}</option></select>
      </FormField>
      <div class="min-w-0">
        <p class="mb-1.5 text-base leading-snug font-semibold text-ink">{{ t('Nội dung công việc') }}</p>
        <RichTextEditor v-if="isLoaded" v-model="form.content" :label="t('Nội dung công việc')" :max-images="5" />
        <LoadState v-else :error="loadError" />
        <p class="mt-1.5 text-sm leading-relaxed text-muted">{{ t('Viết danh sách, dán hoặc kéo ảnh vào ô này. Tối đa 5 ảnh, ảnh được tự thu nhỏ.') }}</p>
      </div>
      <FormField label="Bài học, vướng mắc" optional><textarea v-model="form.reflection" class="input" maxlength="5000" /></FormField>
    </div>
    <FormError :message="save.error" />
    <template #actions>
      <BaseButton icon="close" variant="gray" @click="emit('close')">{{ t('Hủy') }}</BaseButton>
      <BaseButton icon="save" variant="light" :disabled="!isReady || save.pending" @click="save.execute(false)">{{ t('Lưu nháp') }}</BaseButton>
      <BaseButton icon="send" :disabled="!isReady" :pending="save.pending" @click="save.execute(true)">{{ t('Nộp nhật ký') }}</BaseButton>
    </template>
  </BaseModal>
</template>
