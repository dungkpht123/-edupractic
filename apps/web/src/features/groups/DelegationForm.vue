<script setup lang="ts">
import { computed, reactive } from 'vue';
import { api } from '@/api/client';
import type { DelegationRow, Items, PlanSchoolRow } from '@/api/types';
import FormField from '@/components/FormField.vue';
import FormModal from '@/components/FormModal.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { t } from '@/lib/i18n';

const props = defineProps<{ planId: string; delegation: DelegationRow | null }>();
const emit = defineEmits<{ close: [] }>();

const { data } = useApiQuery<Items<PlanSchoolRow>>(`/plans/${props.planId}/host-schools`);
const schools = computed(() => (data.value?.data ?? []).filter((s) => s.status === 'CONFIRMED'));
const form = reactive({ code: props.delegation?.code ?? '', hostSchoolId: props.delegation?.hostSchoolId ?? '' });
const save = useAction(() => (props.delegation ? api.patch(`/delegations/${props.delegation.id}`, form) : api.post(`/plans/${props.planId}/delegations`, form)), {
  inline: true, success: 'Đã lưu đoàn.', done: () => emit('close'),
});
</script>

<template>
  <FormModal :title="delegation ? t('Đổi mã đoàn {code}', { code: delegation.code }) : t('Lập đoàn kiến tập')" :pending="save.pending" :error="save.error" @submit="save.execute()" @close="emit('close')">
    <FormField label="Mã đoàn" full><input v-model="form.code" class="input" required maxlength="20" :placeholder="t('ĐK04')" /></FormField>
    <FormField v-if="!delegation" label="Cơ sở tiếp nhận" full hint="Chỉ hiện cơ sở đã xác nhận tiếp nhận trong đợt.">
      <select v-model="form.hostSchoolId" class="input" required>
        <option value="" disabled>{{ t('Chọn cơ sở') }}</option>
        <option v-for="item in schools" :key="item.hostSchoolId" :value="item.hostSchoolId">{{ item.name }} ({{ t('còn {count} chỗ', { count: item.remaining }) }})</option>
      </select>
    </FormField>
  </FormModal>
</template>
