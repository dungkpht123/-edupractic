<script setup lang="ts">
import NoPlan from '@/components/NoPlan.vue';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import PlanSchoolsPanel from './PlanSchoolsPanel.vue';

const { plan } = useCurrentPlan();
</script>

<template>
  <PlanSchoolsPanel v-if="plan" :plan="plan" :title="plan.name" />
  <NoPlan v-else />
</template>
