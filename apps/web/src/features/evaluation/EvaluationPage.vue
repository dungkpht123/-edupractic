<script setup lang="ts">
import { computed } from 'vue';
import BaseTabs from '@/components/BaseTabs.vue';
import LoadState from '@/components/LoadState.vue';
import PlanSummary from '@/components/PlanSummary.vue';
import { useTab } from '@/composables/useListQuery';
import { useMyEnrollment } from '@/composables/useMyEnrollment';
import { useSessionStore } from '@/stores/session';
import GradebookPanel from './GradebookPanel.vue';
import ResultPanel from './ResultPanel.vue';
import ResultsPanel from './ResultsPanel.vue';

const session = useSessionStore();
const isOffice = computed(() => session.acts('MANAGER', 'LEADER'));
const tab = useTab(() => ['results', 'scoring'] as const);
const { enrollmentId, error } = useMyEnrollment();
</script>

<template>
  <template v-if="isOffice">
    <BaseTabs v-if="session.role === 'SUPER_ADMIN'" v-model="tab" :tabs="[{ value: 'results', label: 'Kết quả cả đợt' }, { value: 'scoring', label: 'Chấm điểm' }]" />
    <GradebookPanel v-if="session.role === 'SUPER_ADMIN' && tab === 'scoring'" />
    <ResultsPanel v-else />
  </template>
  <template v-else-if="session.role === 'STUDENT'">
    <PlanSummary />
    <ResultPanel v-if="enrollmentId" :enrollment-id="enrollmentId" />
    <LoadState v-else :error="error" />
  </template>
  <GradebookPanel v-else />
</template>
