<script setup lang="ts">
import { useRouter } from 'vue-router';
import { useSessionStore } from '@/stores/session';
import { t } from '@/lib/i18n';
import PasswordForm from './PasswordForm.vue';

const session = useSessionStore();
const router = useRouter();
async function onChanged() {
  await session.reload();
  await router.replace({ name: 'dashboard' });
}
async function leave() {
  await session.logout();
  await router.replace({ name: 'login' });
}
</script>

<template>
  <h1 class="mb-1.5 text-2xl font-extrabold">{{ t('Đặt mật khẩu mới') }}</h1>
  <p class="mb-5 text-base leading-normal text-muted">{{ t('Bạn đang dùng mật khẩu tạm. Hãy đặt mật khẩu riêng trước khi tiếp tục.') }}</p>
  <PasswordForm @changed="onChanged" />
  <button type="button" class="link mt-5 text-sm" @click="leave">{{ t('Đăng nhập bằng tài khoản khác') }}</button>
</template>
