<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { api } from '@/api/client';
import type { GroupRow, Items, Requirement } from '@/api/types';
import FormField from '@/components/FormField.vue';
import FormModal from '@/components/FormModal.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { t } from '@/lib/i18n';
import { documentCategoryOptions } from '@/lib/labels';
import { useSessionStore } from '@/stores/session';

const props = defineProps<{ planId: string }>();
const emit = defineEmits<{ close: [] }>();

const session = useSessionStore();
/** The office hands out files to everyone, a supervisor to one of their own groups. */
const isOffice = computed(() => session.acts('MANAGER'));
const { data: groups } = useApiQuery<Items<GroupRow>>(`/plans/${props.planId}/groups`);
const { data: requirements } = useApiQuery<Items<Requirement>>(() => (isOffice.value ? `/plans/${props.planId}/requirements` : null));

const form = reactive({ category: isOffice.value ? 'EVALUATION_FORM' : 'GUIDE', title: '', description: '', groupId: '', requirementId: '' });
const file = ref<File>();
const save = useAction(
  () => {
    const body = new FormData();
    for (const [key, value] of Object.entries(form)) body.append(key, value);
    if (file.value) body.append('file', file.value);
    return api.post(`/plans/${props.planId}/documents`, body);
  },
  { inline: true, success: 'Đã tải lên tài liệu.', done: () => emit('close') },
);
function choose(event: Event) {
  file.value = (event.target as HTMLInputElement).files?.[0];
  if (file.value && !form.title) form.title = file.value.name.replace(/\.[^.]+$/, '');
}
</script>

<template>
  <FormModal :title="t('Tải lên tài liệu')" submit-label="Tải lên" :pending="save.pending" :error="save.error" @submit="save.execute()" @close="emit('close')">
    <FormField label="Tệp" hint="PDF, DOCX, JPG hoặc PNG, tối đa 10 MB." full>
      <input
        type="file"
        required
        accept=".pdf,.docx,.jpg,.jpeg,.png"
        class="input file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-brand-soft file:px-3 file:py-1.5 file:text-sm file:font-bold file:text-brand-ink"
        @change="choose"
      />
    </FormField>
    <FormField label="Tên tài liệu" full><input v-model="form.title" class="input" required maxlength="200" /></FormField>
    <FormField label="Loại">
      <select v-model="form.category" class="input"><option v-for="item in documentCategoryOptions()" :key="item.value" :value="item.value">{{ item.label }}</option></select>
    </FormField>
    <FormField label="Dành cho">
      <select v-model="form.groupId" class="input" :required="!isOffice">
        <option value="" :disabled="!isOffice">{{ isOffice ? t('Cả đợt') : t('Chọn nhóm') }}</option>
        <option v-for="group in groups?.data ?? []" :key="group.id" :value="group.id">{{ group.name }}</option>
      </select>
    </FormField>
    <FormField v-if="isOffice" label="Là mẫu của hạng mục" hint="Sinh viên thấy mẫu này ngay tại hạng mục cần nộp." optional full>
      <select v-model="form.requirementId" class="input">
        <option value="">{{ t('Không gắn với hạng mục nào') }}</option>
        <option v-for="item in requirements?.data ?? []" :key="item.id" :value="item.id">{{ item.title }}</option>
      </select>
    </FormField>
    <FormField label="Hướng dẫn sử dụng" optional full><textarea v-model="form.description" class="input" maxlength="2000" /></FormField>
  </FormModal>
</template>
