<script setup lang="ts">
import { computed, reactive } from 'vue';
import { api } from '@/api/client';
import type { GroupRow, Items, NotificationRow } from '@/api/types';
import FormField from '@/components/FormField.vue';
import FormModal from '@/components/FormModal.vue';
import SearchSelect from '@/components/SearchSelect.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { allRoles, roleLabel } from '@/lib/labels';
import { useSessionStore } from '@/stores/session';
import { t } from '@/lib/i18n';

const props = defineProps<{ notification: NotificationRow | null }>();
const emit = defineEmits<{ close: [] }>();
const session = useSessionStore();
const { plans, planId } = useCurrentPlan();

/** Lecturers write only to the groups they supervise. */
const isLecturer = computed(() => session.role === 'LECTURER');
const form = reactive({
  title: props.notification?.title ?? '', content: props.notification?.content ?? '', targetRole: props.notification?.targetRole ?? '',
  targetPlanId: props.notification ? (props.notification.targetPlanId ?? '') : (planId.value ?? ''), targetGroupId: props.notification?.targetGroupId ?? '',
});
const { data: groups } = useApiQuery<Items<GroupRow>>(() => (form.targetPlanId ? `/plans/${form.targetPlanId}/groups` : null));
const save = useAction(() => (props.notification ? api.patch(`/notifications/${props.notification.id}`, form) : api.post('/notifications', form)), {
  inline: true, success: 'Đã lưu bản nháp. Bấm Gửi khi sẵn sàng.', done: () => emit('close'),
});
</script>

<template>
  <FormModal :title="notification ? t('Sửa bản nháp thông báo') : t('Soạn thông báo')" submit-label="Lưu nháp" :pending="save.pending" :error="save.error" @submit="save.execute()" @close="emit('close')">
    <FormField label="Tiêu đề" full><input v-model="form.title" class="input" required maxlength="200" /></FormField>
    <FormField label="Nội dung" full><textarea v-model="form.content" class="input min-h-32" required maxlength="5000" /></FormField>
    <FormField label="Đợt kiến tập">
      <SearchSelect v-model="form.targetPlanId" :options="(plans).map((item) => ({ value: item.id, label: `${item.code} – ${item.name}` }))" :placeholder="isLecturer ? undefined : 'Toàn hệ thống'" :required="isLecturer" @change="form.targetGroupId = ''" />
    </FormField>
    <FormField label="Nhóm">
      <SearchSelect v-model="form.targetGroupId" :options="(groups?.data ?? []).map((item) => ({ value: item.id, label: item.name }))" :placeholder="isLecturer ? 'Chọn nhóm' : 'Mọi nhóm'" :disabled="!form.targetPlanId" :required="isLecturer" />
    </FormField>
    <FormField label="Vai trò nhận" full>
      <SearchSelect v-model="form.targetRole" :options="(isLecturer ? (['STUDENT', 'MENTOR'] as const) : allRoles).map((role) => ({ value: role, label: roleLabel(role) }))" placeholder="Mọi vai trò" />
    </FormField>
  </FormModal>
</template>
