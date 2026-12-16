<script setup lang="ts">
import { computed } from 'vue';
import BaseTabs from '@/components/BaseTabs.vue';
import { useTab } from '@/composables/useListQuery';
import { useSessionStore } from '@/stores/session';
import AuditTab from './AuditTab.vue';
import PermissionsTab from './PermissionsTab.vue';
import UsersTab from './UsersTab.vue';

const session = useSessionStore();
const tab = useTab(() => (session.role === 'SUPER_ADMIN' ? ['users', 'audit', 'permissions'] as const : ['users', 'audit'] as const));
const tabs = computed(() => {
  const items: { value: 'users' | 'audit' | 'permissions'; label: 'Tài khoản' | 'Nhật ký hệ thống' | 'Phân quyền' }[] = [
    { value: 'users', label: 'Tài khoản' }, { value: 'audit', label: 'Nhật ký hệ thống' },
  ];
  if (session.role === 'SUPER_ADMIN') items.push({ value: 'permissions', label: 'Phân quyền' });
  return items;
});
</script>

<template>
  <BaseTabs v-model="tab" :tabs="tabs" />
  <UsersTab v-if="tab === 'users'" />
  <AuditTab v-else-if="tab === 'audit'" />
  <PermissionsTab v-else />
</template>
