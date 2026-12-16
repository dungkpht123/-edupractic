<script setup lang="ts">
import { GraduationCap } from '@lucide/vue';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { formatDateRange } from '@/lib/format';
import { t } from '@/lib/i18n';
import type { Stat } from '@/lib/stats';

/** The plan in view and the figures of the page below it. */
defineProps<{ stats?: Stat[] }>();
const { plan } = useCurrentPlan();
const tones = { green: 'bg-brand-soft text-brand-ink', orange: 'bg-accent-soft text-accent-ink', red: 'bg-danger-soft text-danger-ink' };
const twoDigits = (value: number) => String(value).padStart(2, '0');
</script>

<template>
  <section v-if="plan" class="mb-4 flex flex-wrap items-center gap-x-5 gap-y-5 rounded-panel border border-line bg-linear-105 from-summary-from to-summary-to px-4 py-4 shadow-panel tablet:px-5 tablet:py-[18px] wide:gap-x-7">
    <div class="flex min-w-0 flex-[1_1_330px] items-center gap-4">
      <span class="grid size-[52px] shrink-0 place-items-center rounded-2xl bg-brand text-white"><GraduationCap :size="27" aria-hidden="true" /></span>
      <div class="min-w-0">
        <h2 class="text-xl leading-snug font-bold">{{ plan.name }}</h2>
        <p class="mt-1.5 flex flex-wrap gap-x-2.5 gap-y-1 text-base text-muted">
          <span>{{ t('Thời gian: {range}', { range: formatDateRange(plan.startDate, plan.endDate) }) }}</span>
          <span aria-hidden="true">|</span><span>{{ t('Cơ sở: {count}', { count: twoDigits(plan.schoolCount) }) }}</span>
          <span aria-hidden="true">|</span><span>{{ t('Nhóm: {count}', { count: twoDigits(plan.groupCount) }) }}</span>
        </p>
      </div>
    </div>
    <ul v-if="stats?.length" class="grid flex-[2_1_560px] grid-cols-2 gap-x-4 gap-y-4 desktop:flex desktop:justify-between desktop:border-l desktop:border-line desktop:pl-5 wide:pl-7">
      <li v-for="stat in stats" :key="stat.label" class="flex min-w-0 items-center gap-2.5 wide:gap-3">
        <span class="grid size-10 shrink-0 place-items-center rounded-xl wide:size-11" :class="tones[stat.tone]"><component :is="stat.icon" :size="21" aria-hidden="true" /></span>
        <div>
          <span class="block text-sm leading-snug text-muted">{{ stat.label }}</span>
          <strong class="mt-0.5 block text-2xl leading-tight font-extrabold tabular-nums">{{ stat.value }}<span v-if="stat.note" class="ml-1.5 text-xs font-normal text-muted">{{ stat.note }}</span></strong>
        </div>
      </li>
    </ul>
  </section>
</template>
