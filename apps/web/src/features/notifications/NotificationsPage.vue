<script setup lang="ts">
import { computed } from 'vue';
import BaseTabs from '@/components/BaseTabs.vue';
import { useTab } from '@/composables/useListQuery';
import { useSessionStore } from '@/stores/session';
import InboxTab from './InboxTab.vue';
import OutboxTab from './OutboxTab.vue';

const session = useSessionStore();
const canSend = computed(() => session.role === 'SUPER_ADMIN' || (session.permissions ? session.permissions.includes('notifications.send') : session.acts('MANAGER', 'LECTURER')));
const tab = useTab(() => ['inbox', 'outbox'] as const);
</script>

<template>
  <BaseTabs v-if="canSend" v-model="tab" :tabs="[{ value: 'inbox', label: 'Hộp thư đến' }, { value: 'outbox', label: 'Thông báo đã soạn' }]" />
  <OutboxTab v-if="canSend && tab === 'outbox'" />
  <InboxTab v-else />
</template>
