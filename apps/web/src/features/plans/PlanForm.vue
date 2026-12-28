<script setup lang="ts">
import { reactive } from 'vue';
import { api } from '@/api/client';
import type { AcademicYear, Items, PlanDetail } from '@/api/types';
import FormField from '@/components/FormField.vue';
import FormModal from '@/components/FormModal.vue';
import SearchSelect from '@/components/SearchSelect.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { t } from '@/lib/i18n';
import { semesterOptions } from '@/lib/labels';

const props = defineProps<{ plan?: PlanDetail }>();
const emit = defineEmits<{ close: []; created: [id: string] }>();

const { data: years } = useApiQuery<Items<AcademicYear>>('/academic-years');
const form = reactive({
  semester: props.plan?.semester ? String(props.plan.semester) : '', code: props.plan?.code ?? '', name: props.plan?.name ?? '', academicYearId: props.plan?.academicYearId ?? '', startDate: props.plan?.startDate ?? '',
  endDate: props.plan?.endDate ?? '', objectives: props.plan?.objectives ?? '', content: props.plan?.content ?? '',
});
type Created = { id: string } | undefined;
const save = useAction(() => (props.plan ? api.patch<Created>(`/plans/${props.plan.id}`, form) : api.post<Created>('/plans', form)), {
  inline: true,
  success: () => (props.plan ? t('Đã lưu kế hoạch.') : t('Đã tạo bản dự thảo. Hãy bổ sung cách đánh giá và hạng mục hồ sơ.')),
  done: (created) => {
    if (created) emit('created', created.id);
    emit('close');
  },
});
</script>

<template>
  <FormModal :title="plan ? t('Sửa kế hoạch') : t('Lập kế hoạch kiến tập')" wide :pending="save.pending" :error="save.error" @submit="save.execute()" @close="emit('close')">
    <FormField label="Mã kế hoạch"><input v-model="form.code" class="input" required maxlength="20" placeholder="KH-2027-01" /></FormField>
    <FormField label="Năm học">
      <SearchSelect v-model="form.academicYearId" :options="(years?.data ?? []).map((item) => ({ value: item.id, label: item.name }))" placeholder="Chọn năm học" required />
    </FormField>
    <FormField label="Học kỳ" optional>
      <SearchSelect v-model="form.semester" :options="semesterOptions()" placeholder="Chưa chọn học kỳ" />
    </FormField>
    <FormField label="Tên kế hoạch" full><input v-model="form.name" class="input" required maxlength="200" /></FormField>
    <FormField label="Ngày bắt đầu"><input v-model="form.startDate" class="input" type="date" required /></FormField>
    <FormField label="Ngày kết thúc"><input v-model="form.endDate" class="input" type="date" :min="form.startDate" required /></FormField>
    <FormField label="Mục tiêu" optional full><textarea v-model="form.objectives" class="input" maxlength="5000" /></FormField>
    <FormField label="Nội dung" optional full><textarea v-model="form.content" class="input min-h-32" maxlength="10000" /></FormField>
  </FormModal>
</template>
