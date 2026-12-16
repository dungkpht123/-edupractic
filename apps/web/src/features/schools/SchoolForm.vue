<script setup lang="ts">
import { reactive } from 'vue';
import { api } from '@/api/client';
import type { HostSchoolRow } from '@/api/types';
import FormField from '@/components/FormField.vue';
import FormModal from '@/components/FormModal.vue';
import { useAction } from '@/composables/useAction';
import { t } from '@/lib/i18n';

const props = defineProps<{ school: HostSchoolRow | null }>();
const emit = defineEmits<{ close: [] }>();

const form = reactive({
  code: props.school?.code ?? '', name: props.school?.name ?? '', address: props.school?.address ?? '', contactName: props.school?.contactName ?? '',
  contactPhone: props.school?.contactPhone ?? '', contactEmail: props.school?.contactEmail ?? '', receptionConditions: props.school?.receptionConditions ?? '',
  isActive: props.school?.isActive ?? true,
});
const save = useAction(() => (props.school ? api.patch(`/host-schools/${props.school.id}`, form) : api.post('/host-schools', form)), {
  inline: true, success: 'Đã lưu thông tin cơ sở.', done: () => emit('close'),
});
</script>

<template>
  <FormModal :title="school ? t('Sửa thông tin {name}', { name: school.name }) : t('Thêm cơ sở tiếp nhận')" :pending="save.pending" :error="save.error" @submit="save.execute()" @close="emit('close')">
    <FormField label="Mã cơ sở"><input v-model="form.code" class="input" required maxlength="20" /></FormField>
    <FormField label="Tên cơ sở"><input v-model="form.name" class="input" required maxlength="150" /></FormField>
    <FormField label="Địa chỉ" full><input v-model="form.address" class="input" required maxlength="255" /></FormField>
    <FormField label="Đầu mối liên hệ" optional><input v-model="form.contactName" class="input" maxlength="100" /></FormField>
    <FormField label="Số điện thoại" optional><input v-model="form.contactPhone" class="input" type="tel" maxlength="20" /></FormField>
    <FormField label="Email" optional full><input v-model="form.contactEmail" class="input" type="email" /></FormField>
    <FormField label="Điều kiện tiếp nhận" optional full><textarea v-model="form.receptionConditions" class="input" maxlength="1000" /></FormField>
    <label class="flex cursor-pointer items-center gap-2 text-base tablet:col-span-2"><input v-model="form.isActive" type="checkbox" class="check" /><span>{{ t('Đang hợp tác') }}</span></label>
  </FormModal>
</template>
