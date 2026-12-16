<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { t } from '@/lib/i18n';
import { useSessionStore } from '@/stores/session';
import BasePanel from './BasePanel.vue';
import EmptyState from './EmptyState.vue';
import LoadState from './LoadState.vue';

/** Stands in for a page that shows one plan while there is none. */
const session = useSessionStore();
const { isLoading } = useCurrentPlan();
</script>

<template>
  <BasePanel>
    <LoadState v-if="isLoading" />
    <EmptyState v-else-if="session.acts('MANAGER', 'LEADER')">
      {{ t('Chưa có đợt kiến tập nào.') }}
      <RouterLink v-if="session.acts('MANAGER')" :to="{ name: 'plans' }" class="link mt-2 block text-center">{{ t('Lập kế hoạch kiến tập') }}</RouterLink>
    </EmptyState>
    <EmptyState v-else>{{ t('Bạn chưa thuộc đợt kiến tập nào đã được công bố.') }}</EmptyState>
  </BasePanel>
</template>
