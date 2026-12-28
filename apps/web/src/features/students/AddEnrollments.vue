<script setup lang="ts">
import { computed, ref } from 'vue';
import { api, EVERYTHING } from '@/api/client';
import type { Paged, PlanRow, StudentRow } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BaseModal from '@/components/BaseModal.vue';
import FormError from '@/components/FormError.vue';
import LoadState from '@/components/LoadState.vue';
import PickList from '@/components/PickList.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { t } from '@/lib/i18n';

const props = defineProps<{ plan: PlanRow }>();
const emit = defineEmits<{ close: [] }>();

const { data, error } = useApiQuery<Paged<StudentRow>>('/students', { notInPlan: props.plan.id, pageSize: EVERYTHING });
const items = computed(() => (data.value?.data ?? []).map((s) => ({ id: s.id, label: s.fullName, sub: `${s.studentCode} · ${s.className}` })));
const selected = ref<string[]>([]);
const save = useAction(() => api.post(`/plans/${props.plan.id}/enrollments`, { studentIds: selected.value }), {
  inline: true, success: () => t('Đã thêm {count} sinh viên vào đợt.', { count: selected.value.length }), done: () => emit('close'),
});
</script>

<template>
  <BaseModal :title="t('Thêm sinh viên vào {plan}', { plan: plan.name })" keep-open @close="emit('close')">
    <LoadState v-if="!data" :error="error" />
    <PickList v-else v-model="selected" :items="items" empty="Mọi sinh viên có hồ sơ đều đã ở trong đợt này." />
    <FormError :message="save.error" />
    <template #actions>
      <BaseButton icon="close" variant="gray" @click="emit('close')">{{ t('Hủy') }}</BaseButton>
      <BaseButton icon="addPerson" :disabled="selected.length === 0" :pending="save.pending" @click="save.execute()">{{ t('Thêm vào đợt') }}</BaseButton>
    </template>
  </BaseModal>
</template>
