<script setup lang="ts">
import { reactive } from 'vue';
import { api } from '@/api/client';
import type { StudentClass, StudentRow } from '@/api/types';
import FormField from '@/components/FormField.vue';
import FormModal from '@/components/FormModal.vue';
import { useAction } from '@/composables/useAction';
import { genderOptions } from '@/lib/labels';
import { t } from '@/lib/i18n';

const props = defineProps<{ student: StudentRow | null; classes: StudentClass[] }>();
const emit = defineEmits<{ close: [] }>();

const form = reactive({
  studentCode: props.student?.studentCode ?? '', fullName: props.student?.fullName ?? '', classId: props.student?.classId ?? '',
  dateOfBirth: props.student?.dateOfBirth ?? '', gender: props.student?.gender ?? '', email: props.student?.email ?? '', phone: props.student?.phone ?? '',
});
const save = useAction(() => (props.student ? api.patch(`/students/${props.student.id}`, form) : api.post('/students', form)), {
  inline: true, success: 'Đã lưu hồ sơ sinh viên.', done: () => emit('close'),
});
</script>

<template>
  <FormModal :title="student ? t('Sửa hồ sơ {name}', { name: student.fullName }) : t('Thêm hồ sơ sinh viên')" :pending="save.pending" :error="save.error" @submit="save.execute()" @close="emit('close')">
    <FormField label="Mã sinh viên"><input v-model="form.studentCode" class="input" required maxlength="20" /></FormField>
    <FormField label="Họ và tên"><input v-model="form.fullName" class="input" required maxlength="100" /></FormField>
    <FormField label="Lớp" full>
      <select v-model="form.classId" class="input" required>
        <option value="" disabled>{{ t('Chọn lớp') }}</option>
        <option v-for="item in classes.filter((c) => c.isActive || c.id === form.classId)" :key="item.id" :value="item.id">{{ item.name }} – {{ item.majorName }}</option>
      </select>
    </FormField>
    <FormField label="Ngày sinh" optional><input v-model="form.dateOfBirth" class="input" type="date" /></FormField>
    <FormField label="Giới tính" optional>
      <select v-model="form.gender" class="input">
        <option value="">{{ t('Chưa khai báo') }}</option>
        <option v-for="item in genderOptions()" :key="item.value" :value="item.value">{{ item.label }}</option>
      </select>
    </FormField>
    <FormField label="Email" optional><input v-model="form.email" class="input" type="email" /></FormField>
    <FormField label="Số điện thoại" optional><input v-model="form.phone" class="input" type="tel" maxlength="20" /></FormField>
  </FormModal>
</template>
