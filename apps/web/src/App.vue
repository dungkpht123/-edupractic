<script setup lang="ts">
import { watchEffect } from 'vue';
import { RouterView, useRoute } from 'vue-router';
import BaseButton from '@/components/BaseButton.vue';
import ConfirmDialog from '@/components/ConfirmDialog.vue';
import { detailTitle } from '@/composables/pageTitle';
import { t } from '@/lib/i18n';
import { failedPage } from '@/lib/loadFailure';

const route = useRoute();
const load = (url: string) => window.location.assign(url);
watchEffect(() => {
  document.title = `${detailTitle.value || (route.meta.title ? t(route.meta.title) : '')} | EduPractic`;
});
</script>

<template>
  <main v-if="failedPage" class="grid min-h-dvh place-items-center p-6 text-center">
    <div role="alert">
      <h1 class="text-2xl font-bold">{{ t('Chưa mở được trang này') }}</h1>
      <p class="mt-2 mb-5 text-base leading-relaxed text-muted">{{ t('Kiểm tra kết nối mạng rồi thử lại. Hệ thống cũng có thể đang được cập nhật.') }}</p>
      <div class="flex flex-wrap justify-center gap-2">
        <BaseButton icon="reset" @click="load(failedPage)">{{ t('Thử lại') }}</BaseButton>
        <BaseButton variant="gray" @click="load('/')">{{ t('Về trang Tổng quan') }}</BaseButton>
      </div>
    </div>
  </main>
  <RouterView v-else />
  <ConfirmDialog />
  <!-- vue3-toastify puts its cards in the element with this class; see composables/toast.ts. -->
  <div class="Toastify" popover="manual"></div>
</template>
