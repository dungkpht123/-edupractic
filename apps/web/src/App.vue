<script setup lang="ts">
import { watchEffect } from 'vue';
import { RouterView, useRoute } from 'vue-router';
import ConfirmDialog from '@/components/ConfirmDialog.vue';
import ToastHost from '@/components/ToastHost.vue';
import { detailTitle } from '@/composables/pageTitle';
import { t } from '@/lib/i18n';

const route = useRoute();
watchEffect(() => {
  document.title = `${detailTitle.value || (route.meta.title ? t(route.meta.title) : '')} | EduPractic`;
});
</script>

<template>
  <RouterView />
  <ConfirmDialog />
  <ToastHost />
</template>
