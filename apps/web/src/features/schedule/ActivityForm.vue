<script setup lang="ts">
import { computed, reactive } from 'vue';
import { api } from '@/api/client';
import type { ActivityRow, GroupRow, PlanRow } from '@/api/types';
import FormField from '@/components/FormField.vue';
import FormModal from '@/components/FormModal.vue';
import { useAction } from '@/composables/useAction';
import { fromDateTimeInput, toDateTimeInput } from '@/lib/format';
import { t } from '@/lib/i18n';

const props = defineProps<{ plan: PlanRow; activity: ActivityRow | null; groups: GroupRow[] }>();
const emit = defineEmits<{ close: [] }>();

const form = reactive({
  groupIds: props.groups.length === 1 ? [props.groups[0]!.id] : ([] as string[]), title: props.activity?.title ?? '', description: props.activity?.description ?? '',
  location: props.activity?.location ?? '', startAt: props.activity ? toDateTimeInput(props.activity.startAt) : '', endAt: props.activity ? toDateTimeInput(props.activity.endAt) : '', reason: '',
});
const needsReason = computed(
  () => props.activity && props.plan.status === 'PUBLISHED' && (form.startAt !== toDateTimeInput(props.activity.startAt) || form.endAt !== toDateTimeInput(props.activity.endAt)),
);
const save = useAction(
  () => {
    const body = { ...form, startAt: fromDateTimeInput(form.startAt), endAt: fromDateTimeInput(form.endAt) };
    return props.activity ? api.patch(`/activities/${props.activity.id}`, body) : api.post(`/plans/${props.plan.id}/activities`, body);
  },
  { inline: true, success: 'Đã lưu hoạt động.', done: () => emit('close') },
);
const min = `${props.plan.startDate}T00:00`;
const max = `${props.plan.endDate}T23:59`;
</script>

<template>
  <FormModal :title="activity ? t('Sửa hoạt động') : t('Thêm hoạt động')" :pending="save.pending" :error="save.error" @submit="save.execute()" @close="emit('close')">
    <FormField label="Nội dung hoạt động" full><input v-model="form.title" class="input" required maxlength="200" /></FormField>
    <FormField label="Bắt đầu"><input v-model="form.startAt" class="input" type="datetime-local" :min="min" :max="max" required /></FormField>
    <FormField label="Kết thúc"><input v-model="form.endAt" class="input" type="datetime-local" :min="form.startAt || min" :max="max" required /></FormField>
    <FormField v-if="needsReason" label="Lý do đổi lịch" hint="Gửi kèm thông báo cho nhóm." full><textarea v-model="form.reason" class="input" required maxlength="500" /></FormField>
    <FormField label="Địa điểm" optional full><input v-model="form.location" class="input" maxlength="200" /></FormField>
    <FormField label="Mô tả, nhiệm vụ" optional full><textarea v-model="form.description" class="input" maxlength="2000" /></FormField>
    <fieldset v-if="!activity" class="tablet:col-span-2">
      <legend class="mb-[5px] text-xs font-[750] text-muted">{{ t('Nhóm thực hiện') }}</legend>
      <div class="flex flex-wrap gap-x-5 gap-y-2.5">
        <label v-for="group in groups" :key="group.id" class="flex cursor-pointer items-center gap-2 text-base"><input v-model="form.groupIds" type="checkbox" class="check" :value="group.id" />{{ group.name }}</label>
      </div>
    </fieldset>
  </FormModal>
</template>
