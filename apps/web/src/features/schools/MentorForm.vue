<script setup lang="ts">
import { reactive } from 'vue';
import { api } from '@/api/client';
import type { HostSchoolRow, MentorRow } from '@/api/types';
import FormField from '@/components/FormField.vue';
import FormModal from '@/components/FormModal.vue';
import { useAction } from '@/composables/useAction';
import { t } from '@/lib/i18n';

const props = defineProps<{ mentor: MentorRow | null; schools: HostSchoolRow[] }>();
const emit = defineEmits<{ close: [] }>();

const form = reactive({
  username: '', fullName: props.mentor?.fullName ?? '', hostSchoolId: props.mentor?.hostSchoolId ?? '', position: props.mentor?.position ?? '',
  email: props.mentor?.email ?? '', phone: props.mentor?.phone ?? '',
});
const save = useAction(() => (props.mentor ? api.patch(`/mentors/${props.mentor.id}`, form) : api.post('/mentors', form)), {
  inline: true, success: 'Đã lưu hồ sơ giáo viên cơ sở.', done: () => emit('close'),
});
</script>

<template>
  <FormModal :title="mentor ? t('Sửa hồ sơ {name}', { name: mentor.fullName }) : t('Thêm giáo viên cơ sở')" :pending="save.pending" :error="save.error" @submit="save.execute()" @close="emit('close')">
    <FormField label="Họ và tên" :full="!!mentor"><input v-model="form.fullName" class="input" required maxlength="100" /></FormField>
    <FormField v-if="!mentor" label="Tên đăng nhập"><input v-model="form.username" class="input" required maxlength="50" autocapitalize="none" /></FormField>
    <FormField label="Cơ sở" full>
      <select v-model="form.hostSchoolId" class="input" required>
        <option value="" disabled>{{ t('Chọn cơ sở') }}</option>
        <option v-for="item in schools" :key="item.id" :value="item.id">{{ item.name }}</option>
      </select>
    </FormField>
    <FormField label="Chức vụ" optional full><input v-model="form.position" class="input" maxlength="100" /></FormField>
    <FormField label="Email" optional><input v-model="form.email" class="input" type="email" /></FormField>
    <FormField label="Số điện thoại" optional><input v-model="form.phone" class="input" type="tel" maxlength="20" /></FormField>
  </FormModal>
</template>
