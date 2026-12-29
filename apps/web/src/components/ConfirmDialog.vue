<script setup lang="ts">
import { ref, watch } from 'vue';
import { currentConfirm } from '@/composables/confirm';
import { useAction } from '@/composables/useAction';
import { t } from '@/lib/i18n';
import BaseButton from './BaseButton.vue';
import BaseModal from './BaseModal.vue';
import FormError from './FormError.vue';
import FormField from './FormField.vue';

const reason = ref('');
function close(yes = false) {
  currentConfirm.value?.answer?.(yes);
  currentConfirm.value = null;
}
const action = useAction(() => currentConfirm.value!.run!(reason.value), {
  inline: true,
  success: () => t(currentConfirm.value?.success ?? 'Đã thực hiện.'),
});
watch(currentConfirm, () => {
  reason.value = '';
  action.error = '';
});
async function submit() {
  if (currentConfirm.value?.answer) return close(true);
  await action.execute();
  if (!action.error) close();
}
</script>

<template>
  <BaseModal v-if="currentConfirm" :key="currentConfirm.title" :title="currentConfirm.title" :keep-open="currentConfirm.needsReason" @close="close()">
    <form @submit.prevent="submit">
      <p class="text-base leading-relaxed text-neutral-ink">{{ currentConfirm.message }}</p>
      <FormField v-if="currentConfirm.needsReason" label="Lý do" class="mt-3.5">
        <textarea v-model="reason" class="input" required maxlength="500" />
      </FormField>
      <FormError :message="action.error" />
      <div class="mt-[17px] flex justify-end gap-2">
        <BaseButton icon="close" variant="gray" @click="close()">{{ currentConfirm.cancelLabel ?? t('Không') }}</BaseButton>
        <BaseButton :icon="currentConfirm.danger ? 'warning' : 'confirm'" type="submit" :variant="currentConfirm.danger ? 'danger' : 'primary'" :pending="action.pending">{{ currentConfirm.confirmLabel }}</BaseButton>
      </div>
    </form>
  </BaseModal>
</template>
