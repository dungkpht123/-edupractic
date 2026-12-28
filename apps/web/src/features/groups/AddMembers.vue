<script setup lang="ts">
import { computed, ref } from 'vue';
import { api, EVERYTHING } from '@/api/client';
import type { EnrollmentRow, GroupRow, Items, Paged, PlanRow, PlanSchoolRow } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BaseModal from '@/components/BaseModal.vue';
import FormError from '@/components/FormError.vue';
import FormField from '@/components/FormField.vue';
import LoadState from '@/components/LoadState.vue';
import PickList from '@/components/PickList.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { t } from '@/lib/i18n';

const props = defineProps<{ group: GroupRow; plan: PlanRow }>();
const emit = defineEmits<{ close: [] }>();

const { data, error } = useApiQuery<Paged<EnrollmentRow>>(`/plans/${props.plan.id}/enrollments`, { pageSize: EVERYTHING });
const { data: schools } = useApiQuery<Items<PlanSchoolRow>>(`/plans/${props.plan.id}/host-schools`);
const remaining = computed(() => schools.value?.data.find((s) => s.hostSchoolId === props.group.hostSchoolId)?.remaining);

const candidates = computed(() =>
  (data.value?.data ?? [])
    .filter((e) => e.status === 'CONFIRMED' && e.groupId !== props.group.id)
    // Students without a group first.
    .sort((a, b) => Number(!!a.groupId) - Number(!!b.groupId)),
);
const items = computed(() => candidates.value.map((e) => ({ id: e.id, label: e.fullName, sub: `${e.studentCode} · ${e.groupName ?? t('Chưa có nhóm')}` })));
const selected = ref<string[]>([]);
const reason = ref('');
const needsReason = computed(() => props.plan.status === 'PUBLISHED' && candidates.value.some((e) => e.groupId && selected.value.includes(e.id)));

const save = useAction(() => api.post(`/groups/${props.group.id}/members`, { enrollmentIds: selected.value, reason: reason.value }), {
  inline: true, success: () => t('Đã xếp {count} sinh viên vào {group}.', { count: selected.value.length, group: props.group.name }), done: () => emit('close'),
});
</script>

<template>
  <BaseModal :title="t('Xếp sinh viên vào {group}', { group: group.name })" keep-open @close="emit('close')">
    <p v-if="remaining !== undefined" class="mb-3 text-base">{{ t('{school} còn nhận được {count} sinh viên.', { school: group.hostSchoolName, count: remaining }) }}</p>
    <LoadState v-if="!data" :error="error" />
    <PickList v-else v-model="selected" :items="items" empty="Mọi sinh viên đã xác nhận đều ở trong nhóm này." />
    <FormField v-if="needsReason" label="Lý do chuyển nhóm" class="mt-3.5"><textarea v-model="reason" class="input" maxlength="500" /></FormField>
    <FormError :message="save.error" />
    <template #actions>
      <BaseButton icon="close" variant="gray" @click="emit('close')">{{ t('Hủy') }}</BaseButton>
      <BaseButton icon="addPerson" :disabled="selected.length === 0 || (needsReason && !reason.trim())" :pending="save.pending" @click="save.execute()">{{ t('Xếp vào nhóm') }}</BaseButton>
    </template>
  </BaseModal>
</template>
