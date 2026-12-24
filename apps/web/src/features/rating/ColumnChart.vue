<script setup lang="ts">
import { computed } from 'vue';
import { formatAverage } from './survey';

export interface ChartColumn { key: string; label: string; value: number; detail?: string; /** Draws the column in the accent color. */ flagged?: boolean }

/** Upright columns for scores from 0 to 5. Every column shows its value and its full name, so it needs no legend. */
const props = defineProps<{ columns: ChartColumn[]; label: string }>();
const summary = computed(() => `${props.label}: ${props.columns.map((column) => `${column.label} ${formatAverage(column.value)}/5`).join(', ')}`);
</script>

<template>
  <div class="scroller" tabindex="0" role="img" :aria-label="summary">
    <div class="chart" :style="{ '--count': columns.length }">
      <div class="plot">
        <span v-for="score in [0, 1, 2, 3, 4, 5]" :key="score" class="line" :style="{ bottom: `${score * 20}%` }"><i>{{ score }}</i></span>
        <div v-for="column in columns" :key="column.key" class="slot">
          <b :style="{ bottom: `${column.value * 20}%` }">{{ formatAverage(column.value) }}</b>
          <span class="column" :class="{ flagged: column.flagged }" :style="{ height: `${column.value * 20}%` }" />
        </div>
      </div>
      <div class="names">
        <p v-for="column in columns" :key="column.key">{{ column.label }}<small v-if="column.detail">{{ column.detail }}</small></p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.scroller { overflow-x: auto; padding-top: 22px; }
.chart { min-width: calc(var(--count) * 82px + 26px); padding-left: 26px; }
.plot, .names { display: grid; grid-template-columns: repeat(var(--count), minmax(0, 1fr)); }
.plot { position: relative; height: 220px; }
.line { position: absolute; left: 0; right: 0; height: 1px; background: var(--color-line); }
.line i { position: absolute; right: calc(100% + 9px); transform: translateY(-50%); color: var(--color-muted); font-size: 12px; font-style: normal; font-variant-numeric: tabular-nums; }
.slot { position: relative; height: 100%; }
.column { position: absolute; bottom: 0; left: 50%; width: 24px; border-radius: 4px 4px 0 0; background: var(--color-brand); transform: translateX(-50%); transition: height 0.25s; }
.column.flagged { background: var(--color-accent); }
.slot b { position: absolute; left: 0; right: 0; padding-bottom: 5px; text-align: center; font-size: 13px; }
.names { margin-top: 10px; }
.names p { padding-inline: 5px; text-align: center; font-size: 12px; line-height: 1.4; }
.names small { display: block; margin-top: 2px; color: var(--color-muted); font-size: 12px; }
</style>
