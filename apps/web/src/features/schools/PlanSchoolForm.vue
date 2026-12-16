<script setup lang="ts">
import { reactive } from 'vue';
import { api, EVERYTHING } from '@/api/client';
import type { HostSchoolRow, Paged, PlanRow, PlanSchoolRow } from '@/api/types';
import FormField from '@/components/FormField.vue';
import FormModal from '@/components/FormModal.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { t } from '@/lib/i18n';

const props = defineProps<{ plan: PlanRow; school: PlanSchoolRow | null }>();
const emit = defineEmits<{ close: [] }>();

const { data: schools } = useApiQuery<Paged<HostSchoolRow>>(props.school ? null : '/host-schools', { notInPlan: props.plan.id, pageSize: EVERYTHING });
const form = reactive({ hostSchoolId: '', quota: props.school?.quota ?? 10, note: props.school?.note ?? '' });
const save = useAction(
  () => {
    const path = `/plans/${props.plan.id}/host-schools`;
    return props.school ? api.patch(`${path}/${props.school.hostSchoolId}`, form) : api.post(path, form);
  },
  { inline: true, success: 'Đã lưu chỉ tiêu tiếp nhận.', done: () => emit('close') },
);
</script>

<template>
  <FormModal :title="school ? t('Chỉ tiêu của {name}', { name: school.name }) : t('Thêm cơ sở vào đợt')" :pending="save.pending" :error="save.error" @submit="save.execute()" @close="emit('close')">
    <FormField v-if="!school" label="Cơ sở" full hint="Chỉ hiện cơ sở còn hợp tác và chưa có trong đợt.">
      <select v-model="form.hostSchoolId" class="input" required>
        <option value="" disabled>{{ t('Chọn cơ sở') }}</option>
        <option v-for="item in schools?.data ?? []" :key="item.id" :value="item.id">{{ item.code }} – {{ item.name }}</option>
      </select>
    </FormField>
    <FormField label="Chỉ tiêu tiếp nhận" full><input v-model.number="form.quota" class="input" type="number" min="1" step="1" required /></FormField>
    <FormField label="Ghi chú" optional full><textarea v-model="form.note" class="input" maxlength="500" /></FormField>
  </FormModal>
</template>
