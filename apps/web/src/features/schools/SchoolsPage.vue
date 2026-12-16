<script setup lang="ts">
import BaseTabs from '@/components/BaseTabs.vue';
import { useTab } from '@/composables/useListQuery';
import DirectoryTab from './DirectoryTab.vue';
import MentorsTab from './MentorsTab.vue';
import PlanSchoolsTab from './PlanSchoolsTab.vue';

const tab = useTab(() => ['plan', 'directory', 'mentors'] as const);
</script>

<template>
  <BaseTabs v-model="tab" :tabs="[{ value: 'plan', label: 'Trong đợt' }, { value: 'directory', label: 'Danh bạ cơ sở' }, { value: 'mentors', label: 'Giáo viên cơ sở' }]" />
  <PlanSchoolsTab v-if="tab === 'plan'" />
  <DirectoryTab v-else-if="tab === 'directory'" />
  <MentorsTab v-else />
</template>
