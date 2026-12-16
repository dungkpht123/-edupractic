<script setup lang="ts">
import { computed } from 'vue';
import EmptyState from '@/components/EmptyState.vue';
import { formatPercent } from '@/lib/format';
import { t } from '@/lib/i18n';

/** Horizontal bars from best to worst grade. One measure, so one colour and no legend. */
const props = defineProps<{ grades: { label: string; count: number }[] }>();
const total = computed(() => props.grades.reduce((sum, grade) => sum + grade.count, 0));
const largest = computed(() => Math.max(...props.grades.map((grade) => grade.count), 1));
</script>

<template>
  <EmptyState v-if="total === 0">{{ t('Chưa có kết quả nào được tổng hợp.') }}</EmptyState>
  <ul v-else class="grid gap-1">
    <li
      v-for="grade in grades"
      :key="grade.label"
      tabindex="0"
      class="group relative grid grid-cols-[84px_1fr_28px] items-center gap-3 rounded-lg px-1.5 py-2 hover:bg-hover"
    >
      <span class="text-sm text-neutral-ink">{{ grade.label }}</span>
      <span class="h-4 border-l border-field"><span class="block h-full rounded-r bg-brand" :style="{ width: `${(grade.count / largest) * 100}%` }" /></span>
      <b class="text-right text-base tabular-nums">{{ grade.count }}</b>
      <span role="tooltip" class="pointer-events-none absolute -top-7 right-0 z-10 hidden rounded-lg bg-toast px-2.5 py-1.5 text-xs text-white shadow-float group-hover:block group-focus-visible:block">
        {{ t('{grade}: {count} sinh viên, {percent}', { grade: grade.label, count: grade.count, percent: formatPercent(grade.count, total) }) }}
      </span>
    </li>
  </ul>
</template>
