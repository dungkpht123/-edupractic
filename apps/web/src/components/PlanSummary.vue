<script setup lang="ts">
import { CalendarDays, GraduationCap, School, UsersRound } from '@lucide/vue';
import { computed } from 'vue';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { formatDateRange } from '@/lib/format';
import { t } from '@/lib/i18n';
import type { Stat } from '@/lib/stats';

/** The plan in view and the figures of the page below it. */
defineProps<{ stats?: Stat[] }>();
const { plan } = useCurrentPlan();
const tones = { green: 'bg-brand-soft text-brand-ink', orange: 'bg-accent-soft text-accent-ink', red: 'bg-danger-soft text-danger-ink' };
// Nothing waiting or missing is not a warning, so a zero stays gray.
const toneOf = ({ tone, value }: Stat) => (tone !== 'green' && Number(value) === 0 ? 'bg-neutral text-neutral-ink' : tones[tone]);
const twoDigits = (value: number) => String(value).padStart(2, '0');
const facts = computed(() => plan.value ? [
  { icon: CalendarDays, text: formatDateRange(plan.value.startDate, plan.value.endDate) },
  { icon: School, text: t('Cơ sở: {count}', { count: twoDigits(plan.value.schoolCount) }) },
  { icon: UsersRound, text: t('Nhóm: {count}', { count: twoDigits(plan.value.groupCount) }) },
] : []);
</script>

<template>
  <section v-if="plan" class="mb-4 rounded-panel border border-line bg-surface p-4 shadow-panel tablet:px-5">
    <div class="flex items-center gap-3">
      <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-white"><GraduationCap :size="21" aria-hidden="true" /></span>
      <div class="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-6 gap-y-1.5">
        <h2 class="text-lg leading-snug font-bold">{{ plan.name }}</h2>
        <ul class="flex flex-wrap gap-x-5 gap-y-1 text-base text-muted">
          <li v-for="fact in facts" :key="fact.text" class="flex items-center gap-1.5 whitespace-nowrap"><component :is="fact.icon" :size="15" aria-hidden="true" />{{ fact.text }}</li>
        </ul>
      </div>
    </div>
    <ul v-if="stats?.length" class="mt-4 flex flex-wrap gap-2.5">
      <li v-for="stat in stats" :key="stat.label" class="flex min-w-0 flex-[1_1_140px] items-center gap-3 rounded-xl border border-line bg-head px-3 py-2.5 tablet:flex-[1_1_165px]">
        <span class="grid size-9 shrink-0 place-items-center rounded-lg" :class="toneOf(stat)"><component :is="stat.icon" :size="18" aria-hidden="true" /></span>
        <div class="min-w-0">
          <span class="block text-sm leading-snug text-muted">{{ stat.label }}</span>
          <span class="mt-0.5 flex flex-wrap items-baseline gap-x-2"><strong class="text-2xl leading-tight font-extrabold tabular-nums">{{ stat.value }}</strong><span v-if="stat.note" class="text-sm text-muted">{{ stat.note }}</span></span>
        </div>
      </li>
    </ul>
  </section>
</template>
