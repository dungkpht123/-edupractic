<script setup lang="ts">
import { computed } from 'vue';
import LoadState from '@/components/LoadState.vue';
import PlanSummary from '@/components/PlanSummary.vue';
import { useMyEnrollment } from '@/composables/useMyEnrollment';
import { useSessionStore } from '@/stores/session';
import FormsPanel from './FormsPanel.vue';
import ResultPanel from './ResultPanel.vue';
import ResultsPanel from './ResultsPanel.vue';

const session = useSessionStore();
const isOffice = computed(() => session.acts('MANAGER', 'LEADER'));
const { enrollmentId, error } = useMyEnrollment();
</script>

<template>
  <template v-if="isOffice">
    <ResultsPanel />
    <FormsPanel v-if="session.role === 'SUPER_ADMIN'" class="mt-4" />
  </template>
  <template v-else-if="session.role === 'STUDENT'">
    <PlanSummary />
    <ResultPanel v-if="enrollmentId" :enrollment-id="enrollmentId" />
    <LoadState v-else :error="error" />
  </template>
  <FormsPanel v-else />
</template>
