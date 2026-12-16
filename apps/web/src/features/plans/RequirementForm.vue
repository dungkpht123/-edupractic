<script setup lang="ts">
import { reactive } from 'vue';
import { api } from '@/api/client';
import type { PlanRow, Requirement } from '@/api/types';
import FormField from '@/components/FormField.vue';
import FormModal from '@/components/FormModal.vue';
import { useAction } from '@/composables/useAction';
import { fromDateTimeInput, toDateTimeInput } from '@/lib/format';
import { t } from '@/lib/i18n';
import { supervisorOptions } from '@/lib/labels';

const props = defineProps<{ plan: PlanRow; requirement: Requirement | null }>();
const emit = defineEmits<{ close: [] }>();

/** After approval only the deadline can move, and only later. */
const isExtension = props.plan.status !== 'DRAFT';
const form = reactive({
  title: props.requirement?.title ?? '', description: props.requirement?.description ?? '', isMandatory: props.requirement?.isMandatory ?? true,
  reviewerKind: props.requirement?.reviewerKind ?? 'LECTURER', dueAt: props.requirement ? toDateTimeInput(props.requirement.dueAt) : `${props.plan.endDate}T23:59`, reason: '',
});
const save = useAction(
  () => {
    const body = { ...form, dueAt: fromDateTimeInput(form.dueAt) };
    return props.requirement ? api.patch(`/requirements/${props.requirement.id}`, body) : api.post(`/plans/${props.plan.id}/requirements`, body);
  },
  { inline: true, success: 'Đã lưu hạng mục.', done: () => emit('close') },
);
</script>

<template>
  <FormModal
    :title="isExtension ? t('Gia hạn nộp {title}', { title: form.title }) : requirement ? t('Sửa hạng mục') : t('Thêm hạng mục hồ sơ')"
    :pending="save.pending"
    :error="save.error"
    @submit="save.execute()"
    @close="emit('close')"
  >
    <template v-if="!isExtension">
      <FormField label="Tên hạng mục" full><input v-model="form.title" class="input" required maxlength="200" /></FormField>
      <FormField label="Hướng dẫn" optional full><textarea v-model="form.description" class="input" maxlength="1000" /></FormField>
    </template>
    <FormField label="Hạn nộp" :full="isExtension"><input v-model="form.dueAt" class="input" type="datetime-local" required /></FormField>
    <FormField v-if="isExtension" label="Lý do" full><textarea v-model="form.reason" class="input" required maxlength="500" /></FormField>
    <template v-else>
      <FormField label="Người duyệt">
        <select v-model="form.reviewerKind" class="input"><option v-for="item in supervisorOptions()" :key="item.value" :value="item.value">{{ item.label }}</option></select>
      </FormField>
      <label class="flex cursor-pointer items-center gap-2 text-base tablet:col-span-2"><input v-model="form.isMandatory" type="checkbox" class="check" /><span>{{ t('Bắt buộc nộp để hoàn thành đợt kiến tập') }}</span></label>
    </template>
  </FormModal>
</template>
