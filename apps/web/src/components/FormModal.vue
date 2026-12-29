<script setup lang="ts">
import type { ButtonIcon } from '@/lib/buttonIcons';
import { t, type Label } from '@/lib/i18n';
import BaseButton from './BaseButton.vue';
import BaseModal from './BaseModal.vue';
import FormError from './FormError.vue';

withDefaults(defineProps<{ title: string; submitLabel?: Label; pending?: boolean; error?: string; wide?: boolean }>(), { submitLabel: 'Lưu' });
const emit = defineEmits<{ submit: []; close: [] }>();
const submitIcons: Partial<Record<Label, ButtonIcon>> = { 'Gửi': 'send', 'Giao bài': 'send', 'Tải lên': 'upload', 'Đóng': 'confirm' };
</script>

<template>
  <BaseModal :title="title" :wide="wide" keep-open @close="emit('close')">
    <form @submit.prevent="emit('submit')">
      <div class="grid grid-cols-1 gap-4 tablet:grid-cols-2"><slot /></div>
      <FormError :message="error" />
      <div class="mt-5 flex justify-end gap-2 border-t border-line pt-4">
        <BaseButton icon="close" variant="gray" @click="emit('close')">{{ t('Hủy') }}</BaseButton>
        <BaseButton :icon="submitIcons[submitLabel] ?? 'save'" type="submit" :pending="pending">{{ t(submitLabel) }}</BaseButton>
      </div>
    </form>
  </BaseModal>
</template>
