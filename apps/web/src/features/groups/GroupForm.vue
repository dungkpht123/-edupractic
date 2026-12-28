<script setup lang="ts">
import { reactive } from 'vue';
import { api, EVERYTHING } from '@/api/client';
import type { GroupRow, LecturerRow, MentorRow, Paged } from '@/api/types';
import FormField from '@/components/FormField.vue';
import FormModal from '@/components/FormModal.vue';
import SearchSelect from '@/components/SearchSelect.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { t } from '@/lib/i18n';

const props = defineProps<{ delegation: { id: string; code: string; hostSchoolId: string; hostSchoolName: string }; group: GroupRow | null }>();
const emit = defineEmits<{ close: [] }>();

const { data: lecturers } = useApiQuery<Paged<LecturerRow>>('/lecturers', { pageSize: EVERYTHING });
const { data: mentors } = useApiQuery<Paged<MentorRow>>('/mentors', { hostSchoolId: props.delegation.hostSchoolId, pageSize: EVERYTHING });
const form = reactive({ name: props.group?.name ?? '', lecturerId: props.group?.lecturerId ?? '', mentorId: props.group?.mentorId ?? '' });
const save = useAction(() => (props.group ? api.patch(`/groups/${props.group.id}`, form) : api.post(`/delegations/${props.delegation.id}/groups`, form)), {
  inline: true, success: 'Đã lưu nhóm.', done: () => emit('close'),
});
</script>

<template>
  <FormModal :title="group ? t('Phân công {name}', { name: group.name }) : t('Thêm nhóm vào đoàn {code}', { code: delegation.code })" :pending="save.pending" :error="save.error" @submit="save.execute()" @close="emit('close')">
    <FormField label="Tên nhóm" full><input v-model="form.name" class="input" required maxlength="50" :placeholder="t('Nhóm 04')" /></FormField>
    <FormField label="Giảng viên hướng dẫn" full>
      <SearchSelect v-model="form.lecturerId" :options="(lecturers?.data ?? []).map((item) => ({ value: item.id, label: item.displayName }))" placeholder="Chưa phân công" />
    </FormField>
    <FormField label="Giáo viên cơ sở" full>
      <SearchSelect v-model="form.mentorId" :options="(mentors?.data ?? []).map((item) => ({ value: item.id, label: item.position ? `${item.fullName} – ${item.position}` : item.fullName }))" placeholder="Chưa phân công" />
    </FormField>
  </FormModal>
</template>
