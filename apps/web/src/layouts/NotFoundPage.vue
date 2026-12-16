<script setup lang="ts">
import { RouterLink } from 'vue-router';
import BasePanel from '@/components/BasePanel.vue';
import EmptyState from '@/components/EmptyState.vue';
import { t } from '@/lib/i18n';
</script>

<template>
  <BasePanel>
    <EmptyState>{{ t('Trang này không tồn tại hoặc đã được chuyển đi.') }} <RouterLink :to="{ name: 'dashboard' }" class="link">{{ t('Về trang Tổng quan') }}</RouterLink></EmptyState>
  </BasePanel>
</template>
