<script setup lang="ts">
import { Check, Copy } from '@lucide/vue';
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
      <BaseButton variant="light" size="sm" @click="copy"><component :is="copied ? Check : Copy" :size="14" /><span>{{ copied ? t('Đã chép') : t('Sao chép') }}</span></BaseButton>
    </div>
    <template #actions><BaseButton @click="emit('close')">{{ t('Đã lưu mật khẩu') }}</BaseButton></template>
  </BaseModal>
</template>
