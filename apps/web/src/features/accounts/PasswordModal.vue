<script setup lang="ts">
import { ref } from 'vue';
import BaseButton from '@/components/BaseButton.vue';
import BaseModal from '@/components/BaseModal.vue';
import { t } from '@/lib/i18n';

const props = defineProps<{ username: string; password: string }>();
const emit = defineEmits<{ close: [] }>();
const copied = ref(false);
async function copy() {
  await navigator.clipboard.writeText(props.password);
  copied.value = true;
}
</script>

<template>
  <BaseModal :title="t('Mật khẩu tạm của {username}', { username })" keep-open @close="emit('close')">
    <p class="text-base leading-relaxed">{{ t('Hãy chuyển mật khẩu này cho người dùng. Mật khẩu chỉ hiện một lần và phải đổi ngay ở lần đăng nhập đầu tiên.') }}</p>
    <div class="mt-3.5 flex items-center gap-2.5 rounded-xl bg-canvas p-3.5">
      <code class="flex-1 text-lg font-bold break-all select-all">{{ password }}</code>
      <BaseButton :icon="copied ? 'confirm' : 'copy'" variant="light" size="sm" @click="copy">{{ copied ? t('Đã chép') : t('Sao chép') }}</BaseButton>
    </div>
    <template #actions><BaseButton icon="confirm" @click="emit('close')">{{ t('Đã lưu mật khẩu') }}</BaseButton></template>
  </BaseModal>
</template>
