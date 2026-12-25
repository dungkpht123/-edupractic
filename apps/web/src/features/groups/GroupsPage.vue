<script setup lang="ts">
import { computed } from 'vue';
import BaseTabs from '@/components/BaseTabs.vue';
import NoPlan from '@/components/NoPlan.vue';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { useTab } from '@/composables/useListQuery';
import { useSessionStore } from '@/stores/session';
import DelegationsTab from './DelegationsTab.vue';
import LecturersTab from './LecturersTab.vue';
import MyGroups from './MyGroups.vue';

const session = useSessionStore();
const { plan } = useCurrentPlan();
const isOffice = computed(() => session.acts('MANAGER', 'LEADER', 'SUPER_ADMIN'));
const tab = useTab(() => ['groups', 'lecturers'] as const);
</script>

<template>
  <template v-if="!isOffice"><MyGroups v-if="plan" /><NoPlan v-else /></template>
  <template v-else>
    <BaseTabs v-model="tab" :tabs="[{ value: 'groups', label: 'Đoàn và nhóm' }, { value: 'lecturers', label: 'Giảng viên' }]" />
    <LecturersTab v-if="tab === 'lecturers'" />
    <DelegationsTab v-else-if="plan" />
    <NoPlan v-else />
  </template>
</template>
