<script setup lang="ts">
import { computed, ref } from 'vue';
import { formatAverage } from './survey';

/** Scores from 0 to 5 on one spoke each. The spokes are numbered; the caller lists what the numbers mean. */
const props = defineProps<{ points: { label: string; value: number }[]; label: string }>();

const RADIUS = 100;
const at = (index: number, value: number) => {
  const angle = (index / props.points.length) * 2 * Math.PI;
  return { x: Math.sin(angle) * (value / 5) * RADIUS, y: -Math.cos(angle) * (value / 5) * RADIUS };
};
const dots = computed(() => props.points.map((point, index) => ({ ...point, ...at(index, point.value), end: at(index, 5), tag: at(index, 5.6) })));
const outline = computed(() => dots.value.map((dot) => `${dot.x},${dot.y}`).join(' '));
const summary = computed(() => `${props.label}: ${props.points.map((point) => `${point.label} ${formatAverage(point.value)}/5`).join(', ')}`);
const active = ref<number | null>(null);
const tip = computed(() => (active.value === null ? undefined : dots.value[active.value]));
</script>

<template>
  <div class="radar">
    <svg viewBox="-125 -125 250 250" role="img" :aria-label="summary">
      <circle v-for="ring in 5" :key="ring" class="grid-line" :r="(ring / 5) * RADIUS" />
      <line v-for="(dot, index) in dots" :key="index" class="grid-line" :x2="dot.end.x" :y2="dot.end.y" />
      <polygon class="area" :points="outline" />
      <text v-for="ring in 5" :key="ring" class="tick" x="3" :y="-(ring / 5) * RADIUS + 8">{{ ring }}</text>
      <g v-for="(dot, index) in dots" :key="index" @pointerenter="active = index" @pointerleave="active = null">
        <circle class="hit" :cx="dot.x" :cy="dot.y" r="13" />
        <circle class="dot" :cx="dot.x" :cy="dot.y" :r="active === index ? 6 : 4" />
        <text class="tag" :x="dot.tag.x" :y="dot.tag.y">{{ index + 1 }}</text>
      </g>
    </svg>
    <div v-if="tip" class="tip" :style="{ left: `${((tip.x + 125) / 250) * 100}%`, top: `${((tip.y + 125) / 250) * 100}%` }">
      <b>{{ tip.label }}</b><span>{{ formatAverage(tip.value) }}/5</span>
    </div>
  </div>
</template>

<style scoped>
.radar { position: relative; width: 100%; max-width: 380px; margin-inline: auto; }
.radar svg { display: block; width: 100%; }
.grid-line { fill: none; stroke: var(--color-line); stroke-width: 1; vector-effect: non-scaling-stroke; }
.area { fill: var(--color-brand); fill-opacity: 0.14; stroke: var(--color-brand); stroke-width: 2; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
.hit { fill: transparent; }
.dot { fill: var(--color-brand); stroke: var(--color-surface); stroke-width: 1.5; }
.tick { font-size: 7px; fill: var(--color-muted); }
.tag { font-size: 9px; font-weight: 700; fill: var(--color-ink); text-anchor: middle; dominant-baseline: central; }
.tip {
  position: absolute;
  z-index: 10;
  display: grid;
  gap: 2px;
  width: max-content;
  max-width: 220px;
  padding: 8px 11px;
  border: 1px solid var(--color-line);
  border-radius: 10px;
  background: var(--color-surface);
  box-shadow: var(--shadow-menu);
  font-size: 13px;
  pointer-events: none;
  transform: translate(-50%, calc(-100% - 12px));
}
</style>
