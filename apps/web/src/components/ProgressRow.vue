<script setup lang="ts">
import { computed } from 'vue';
import type { Metric } from '@/api/types';
import { formatPercent } from '@/lib/format';

const props = defineProps<{ metric: Metric }>();
const width = computed(() => (props.metric.total ? (props.metric.done / props.metric.total) * 100 : 0));
</script>

<template>
  <div class="grid grid-cols-[1fr_auto] items-center gap-2">
    <span class="text-sm text-neutral-ink">{{ metric.label }} <span class="text-muted">({{ metric.done }}/{{ metric.total }})</span></span>
    <strong class="text-lg">{{ formatPercent(metric.done, metric.total) }}</strong>
    <div class="col-span-full h-[9px] overflow-hidden rounded-[20px] bg-track">
      <div class="h-full rounded-[20px] bg-brand" :style="{ width: `${width}%` }" />
    </div>
  </div>
</template>
