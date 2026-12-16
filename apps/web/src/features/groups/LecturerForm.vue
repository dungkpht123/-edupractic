<script setup lang="ts">
import { reactive } from 'vue';
import { api } from '@/api/client';
import type { LecturerRow } from '@/api/types';
import FormField from '@/components/FormField.vue';
import FormModal from '@/components/FormModal.vue';
import { useAction } from '@/composables/useAction';
import { t } from '@/lib/i18n';

const props = defineProps<{ lecturer: LecturerRow | null }>();
const emit = defineEmits<{ close: [] }>();

const form = reactive({
  lecturerCode: props.lecturer?.lecturerCode ?? '', academicTitle: props.lecturer?.academicTitle ?? '', fullName: props.lecturer?.fullName ?? '',
  email: props.lecturer?.email ?? '', phone: props.lecturer?.phone ?? '',
});
const save = useAction(() => (props.lecturer ? api.patch(`/lecturers/${props.lecturer.id}`, form) : api.post('/lecturers', form)), {
  inline: true, success: 'Đã lưu hồ sơ giảng viên.', done: () => emit('close'),
});
</script>

<template>
  <FormModal :title="lecturer ? t('Sửa hồ sơ {name}', { name: lecturer.fullName }) : t('Thêm hồ sơ giảng viên')" :pending="save.pending" :error="save.error" @submit="save.execute()" @close="emit('close')">
    <FormField label="Mã giảng viên"><input v-model="form.lecturerCode" class="input" required maxlength="20" /></FormField>
    <FormField label="Học hàm, học vị" optional><input v-model="form.academicTitle" class="input" maxlength="20" placeholder="ThS." /></FormField>
    <FormField label="Họ và tên" full><input v-model="form.fullName" class="input" required maxlength="100" /></FormField>
    <FormField label="Email" optional><input v-model="form.email" class="input" type="email" /></FormField>
    <FormField label="Số điện thoại" optional><input v-model="form.phone" class="input" type="tel" maxlength="20" /></FormField>
  </FormModal>
</template>
