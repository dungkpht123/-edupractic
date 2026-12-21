<script setup lang="ts">
import { computed } from 'vue';
import BaseTabs from '@/components/BaseTabs.vue';
import { useTab } from '@/composables/useListQuery';
import { useSessionStore } from '@/stores/session';
import EnrollmentsTab from './EnrollmentsTab.vue';
import MyProfile from './MyProfile.vue';
import ProfilesTab from './ProfilesTab.vue';

const session = useSessionStore();
const isOffice = computed(() => session.acts('MANAGER', 'LEADER', 'SUPER_ADMIN'));
const tab = useTab(() => ['enrolled', 'all'] as const);
</script>

<template>
  <MyProfile v-if="session.role === 'STUDENT'" />
  <template v-else>
    <BaseTabs v-if="isOffice" v-model="tab" :tabs="[{ value: 'enrolled', label: 'Trong đợt' }, { value: 'all', label: 'Tất cả hồ sơ' }]" />
    <ProfilesTab v-if="isOffice && tab === 'all'" />
    <EnrollmentsTab v-else />
  </template>
</template>
