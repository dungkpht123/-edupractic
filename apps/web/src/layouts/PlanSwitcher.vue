<script setup lang="ts">
import { ChevronDown } from '@lucide/vue';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { t } from '@/lib/i18n';

const { plans, planId, select } = useCurrentPlan();
</script>

<template>
  <label v-if="plans.length" class="flex min-w-0 max-w-full items-center">
    <select
      class="w-[520px] max-w-full min-w-0 appearance-none truncate bg-transparent py-2.5 pr-1 pl-3.5 text-md font-semibold text-ink"
      :aria-label="t('Đợt kiến tập đang xem')"
      :value="planId ?? ''"
      @change="select(($event.target as HTMLSelectElement).value)"
    >
      <option v-for="plan in plans" :key="plan.id" :value="plan.id">{{ plan.name }}</option>
    </select>
    <ChevronDown :size="16" class="mr-3 shrink-0 text-muted" aria-hidden="true" />
  </label>
</template>
