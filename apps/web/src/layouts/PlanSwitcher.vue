<script setup lang="ts">
import { ChevronDown, GraduationCap } from '@lucide/vue';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { t } from '@/lib/i18n';

const { plans, planId, select } = useCurrentPlan();
</script>

<template>
  <label v-if="plans.length" class="flex h-[46px] min-w-0 items-center gap-2.5 rounded-xl border border-line bg-surface pl-3.5 focus-within:border-brand hover:border-hover-line">
    <GraduationCap :size="18" class="shrink-0 text-brand-ink" aria-hidden="true" />
    <select
      class="-mr-9 h-full w-full min-w-0 appearance-none truncate bg-transparent pr-9 text-md font-semibold text-ink outline-none"
      :aria-label="t('Đợt kiến tập đang xem')"
      :value="planId ?? ''"
      @change="select(($event.target as HTMLSelectElement).value)"
    >
      <option v-for="plan in plans" :key="plan.id" :value="plan.id">{{ plan.name }}</option>
    </select>
    <ChevronDown :size="16" class="pointer-events-none mr-3 shrink-0 text-muted" aria-hidden="true" />
  </label>
</template>
