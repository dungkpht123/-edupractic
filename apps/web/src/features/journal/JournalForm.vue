<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { api } from '@/api/client';
import type { JournalRow, PlanRow } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BaseModal from '@/components/BaseModal.vue';
import FormError from '@/components/FormError.vue';
import FormField from '@/components/FormField.vue';
import NoticeBox from '@/components/NoticeBox.vue';
import { useAction } from '@/composables/useAction';
import { dayOf } from '@/lib/format';
import { t } from '@/lib/i18n';

const props = defineProps<{ plan: PlanRow; enrollmentId: string; entry: JournalRow | null }>();
const emit = defineEmits<{ close: [] }>();

const today = dayOf(new Date());
const latest = today < props.plan.endDate ? today : props.plan.endDate;
const form = reactive({ day: props.entry?.day ?? latest, content: props.entry?.content ?? '', reflection: props.entry?.reflection ?? '' });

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
const isReady = computed(() => !!form.day && !!form.content.trim());
</script>

<template>
  <BaseModal :title="entry ? t('Sửa nhật ký') : t('Viết nhật ký')" keep-open @close="emit('close')">
    <NoticeBox v-if="entry?.status === 'NEEDS_REVISION' && entry.reviewComment">{{ t('Góp ý: {comment}', { comment: entry.reviewComment }) }}</NoticeBox>
    <div class="grid gap-3.5">
      <FormField label="Ngày" hint="Mỗi ngày một nhật ký, trong thời gian kiến tập."><input v-model="form.day" class="input" type="date" :min="plan.startDate" :max="latest" required /></FormField>
      <FormField label="Nội dung công việc"><textarea v-model="form.content" class="input min-h-40" maxlength="5000" /></FormField>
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
