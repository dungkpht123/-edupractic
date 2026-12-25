<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { api, EVERYTHING } from '@/api/client';
import type { ActivityRow, EnrollmentRow, FeedbackRow, Paged, SupervisorKind } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BaseModal from '@/components/BaseModal.vue';
import FormError from '@/components/FormError.vue';
import FormField from '@/components/FormField.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { supervisorOptions } from '@/lib/labels';
import { useSessionStore } from '@/stores/session';

/** Without `enrollmentId` the author first chooses a student. */
const props = defineProps<{ planId: string; enrollmentId?: string; draft?: FeedbackRow; open?: boolean }>();
const emit = defineEmits<{ close: [] }>();
const session = useSessionStore();

const form = reactive({
  enrollmentId: props.draft?.enrollmentId ?? props.enrollmentId ?? '', activityId: props.draft?.activityId ?? '', content: props.draft?.content ?? '',
  authorKind: (props.draft?.authorKind ?? 'LECTURER') as SupervisorKind,
});
const { data: students } = useApiQuery<Paged<EnrollmentRow>>(`/plans/${props.planId}/enrollments`, { pageSize: EVERYTHING });
const student = computed(() => students.value?.data.find((s) => s.id === form.enrollmentId));
const { data: activities } = useApiQuery<Paged<ActivityRow>>(
  () => (student.value?.groupId ? `/plans/${props.planId}/activities` : null), () => ({ groupId: student.value?.groupId, pageSize: EVERYTHING }),
);

// Remembered, so that a retry after a failed send does not create a second draft.
const draftId = ref(props.draft?.id);
const save = useAction(
  async (send: boolean) => {
    if (draftId.value) await api.patch(`/feedbacks/${draftId.value}`, { content: form.content, activityId: form.activityId });
    else draftId.value = (await api.post<{ id: string }>(`/enrollments/${form.enrollmentId}/feedbacks`, session.role === 'SUPER_ADMIN' ? form : { enrollmentId: form.enrollmentId, activityId: form.activityId, content: form.content })).id;
    if (send) await api.post(`/feedbacks/${draftId.value}/send`);
  },
  { inline: true, success: (_, send) => (send ? t('Đã gửi nhận xét cho sinh viên.') : t('Đã lưu bản nháp.')), done: () => emit('close') },
);
const isReady = computed(() => !!form.enrollmentId && !!form.content.trim());
</script>

<template>
  <BaseModal :title="draft ? t('Sửa bản nháp nhận xét') : t('Viết nhận xét')" keep-open @close="emit('close')">
    <div class="grid gap-[11px]">
      <FormField v-if="session.role === 'SUPER_ADMIN' && !draftId" label="Phía nhận xét">
        <select v-model="form.authorKind" class="input">
          <option v-for="item in supervisorOptions()" :key="item.value" :value="item.value">{{ item.label }}</option>
        </select>
      </FormField>
      <FormField label="Sinh viên">
        <select v-model="form.enrollmentId" class="input" :disabled="!!draftId || !!enrollmentId" @change="form.activityId = ''">
          <option value="" disabled>{{ t('Chọn sinh viên') }}</option>
          <option v-for="item in students?.data ?? []" :key="item.id" :value="item.id">{{ item.studentCode }} – {{ item.fullName }}</option>
        </select>
      </FormField>
      <FormField label="Gắn với hoạt động" optional>
        <select v-model="form.activityId" class="input" :disabled="!student">
          <option value="">{{ t('Nhận xét chung') }}</option>
          <option v-for="item in activities?.data ?? []" :key="item.id" :value="item.id">{{ item.title }} ({{ formatDate(item.startAt) }})</option>
        </select>
      </FormField>
      <FormField label="Nội dung nhận xét" hint="Sau khi gửi, nhận xét không sửa hoặc xóa được.">
        <textarea v-model="form.content" class="input min-h-36" maxlength="2000" />
      </FormField>
    </div>
    <FormError :message="props.open === false ? t('Đợt đã khóa nên bản nháp chỉ còn để xem.') : save.error" />
    <template #actions>
      <BaseButton variant="gray" @click="emit('close')">{{ t('Hủy') }}</BaseButton>
      <BaseButton variant="light" :disabled="props.open === false || !isReady || save.pending" @click="save.execute(false)">{{ t('Lưu nháp') }}</BaseButton>
      <BaseButton :disabled="props.open === false || !isReady" :pending="save.pending" @click="save.execute(true)">{{ t('Gửi cho sinh viên') }}</BaseButton>
    </template>
  </BaseModal>
</template>
