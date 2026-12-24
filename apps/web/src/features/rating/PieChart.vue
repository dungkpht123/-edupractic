<script setup lang="ts">
import { computed, ref } from 'vue';
import { formatShare } from './survey';

export interface Slice { key: string; label: string; count: number; /** Count with its unit, such as "12 ratings". */ detail: string; color: string; ink: string }

/** A ring. Slices keep the given order, clockwise from the top. The default slot sits in the middle. */
const props = defineProps<{ slices: Slice[]; label: string; legend?: boolean }>();

const OUTER = 100;
const INNER = 60;
const GAP = 2;
/** Below this share a percentage no longer fits on its slice. The legend still shows it. */
const MIN_LABEL = 0.09;

const total = computed(() => props.slices.reduce((sum, slice) => sum + slice.count, 0));
// Each slice is a dash of a thick circle, so one slice of 100% needs no special case.
const RADIUS = (OUTER + INNER) / 2;
const LENGTH = 2 * Math.PI * RADIUS;
const arcs = computed(() => {
  const shown = props.slices.filter((slice) => slice.count > 0);
  let start = 0;
  return shown.map((slice) => {
    const share = slice.count / total.value;
    const angle = (start + share / 2) * 2 * Math.PI;
    const dash = shown.length === 1 ? LENGTH : Math.max(share * LENGTH - GAP, 1);
    const arc = {
      slice, dash, offset: -start * LENGTH,
      labelled: share >= MIN_LABEL,
      x: Math.sin(angle) * RADIUS,
      y: -Math.cos(angle) * RADIUS,
    };
    start += share;
    return arc;
  });
});
const summary = computed(() =>
  `${props.label}: ${props.slices.map((slice) => `${slice.label} ${slice.detail} (${formatShare(slice.count, total.value)})`).join(', ')}`);

const active = ref<string | null>(null);
const pointer = ref<{ x: number; y: number } | null>(null);
const tip = computed(() => (pointer.value ? props.slices.find((slice) => slice.key === active.value) : undefined));

function point(event: PointerEvent, key: string) {
  const box = (event.currentTarget as Element).closest('.plot')!.getBoundingClientRect();
  active.value = key;
  pointer.value = { x: event.clientX - box.left, y: event.clientY - box.top };
}
function leave() {
  active.value = null;
  pointer.value = null;
}
</script>

<template>
  <div class="pie">
    <div class="body">
      <div class="plot">
        <svg viewBox="-100 -100 200 200" role="img" :aria-label="summary">
          <circle
            v-for="arc in arcs" :key="arc.slice.key" class="slice" :class="{ dim: active && active !== arc.slice.key }"
            :r="RADIUS" fill="none" :stroke="arc.slice.color" :stroke-width="OUTER - INNER"
            :stroke-dasharray="`${arc.dash} ${LENGTH - arc.dash}`" :stroke-dashoffset="arc.offset" transform="rotate(-90)"
            @pointermove="point($event, arc.slice.key)" @pointerleave="leave"
          />
          <template v-for="arc in arcs" :key="arc.slice.key">
            <text v-if="arc.labelled" class="share" :x="arc.x" :y="arc.y" :fill="arc.slice.ink">{{ formatShare(arc.slice.count, total) }}</text>
          </template>
        </svg>
        <div class="center"><slot /></div>
        <div v-if="tip && pointer" class="tip" :style="{ left: `${pointer.x}px`, top: `${pointer.y}px` }">
          <b>{{ tip.label }}</b>
          <span>{{ tip.detail }} · {{ formatShare(tip.count, total) }}</span>
        </div>
      </div>
      <ul v-if="legend" class="legend">
        <li v-for="slice in slices" :key="slice.key" :class="{ dim: active && active !== slice.key }" @pointerenter="active = slice.key" @pointerleave="leave">
          <span class="swatch" :style="{ background: slice.color }" aria-hidden="true" />
          <span>{{ slice.label }}</span>
          <span class="count">{{ slice.detail }}</span>
          <b>{{ formatShare(slice.count, total) }}</b>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.pie { container-type: inline-size; }
.plot { position: relative; width: 100%; max-width: 230px; margin-inline: auto; }
.plot svg { display: block; width: 100%; }
.slice { pointer-events: stroke; transition: opacity 0.15s; }
.dim { opacity: 0.35; }
.share { font-size: 11px; font-weight: 700; text-anchor: middle; dominant-baseline: central; pointer-events: none; }
.center {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  text-align: center;
  pointer-events: none;
}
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
.legend { display: grid; align-content: center; margin-top: 16px; }
@container (min-width: 460px) {
  .body:has(.legend) { display: grid; grid-template-columns: 210px minmax(0, 1fr); align-items: center; gap: 24px; }
  .legend { margin-top: 0; }
}
.legend li {
  display: grid;
  grid-template-columns: 12px minmax(0, 1fr) auto 52px;
  align-items: center;
  gap: 10px;
  padding: 8px 6px;
  border-bottom: 1px solid var(--color-row);
  font-size: 13px;
  transition: opacity 0.15s;
}
.legend li:last-child { border-bottom: 0; }
.legend b { text-align: right; font-variant-numeric: tabular-nums; }
.count { color: var(--color-muted); font-variant-numeric: tabular-nums; }
.swatch { width: 12px; height: 12px; border-radius: 4px; }
</style>
