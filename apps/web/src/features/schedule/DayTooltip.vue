<script setup lang="ts">
import { onMounted, onUnmounted, useTemplateRef } from 'vue';
import type { ActivityRow } from '@/api/types';
import StatusPill from '@/components/StatusPill.vue';
import { dayOf, formatDate, formatTime } from '@/lib/format';
import { locale, t } from '@/lib/i18n';

/** The activities of one day, beside the cell that is pointed at or focused. */
const props = defineProps<{ day: string; activities: ActivityRow[]; anchor: HTMLElement }>();

const SHOWN = 6;
const GAP = 8;
const MARGIN = 12;

const dayTitle = () =>
  new Intl.DateTimeFormat(locale(), { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(`${props.day}T12:00:00+07:00`));
const timeOf = ({ startAt, endAt }: ActivityRow) =>
  dayOf(startAt) === dayOf(endAt)
    ? `${formatTime(startAt)} – ${formatTime(endAt)}`
    : [startAt, endAt].map((at) => `${formatTime(at)} ${formatDate(at).slice(0, 5)}`).join(' – ');

const card = useTemplateRef('card');
const clamp = (value: number, max: number) => Math.max(MARGIN, Math.min(value, max - MARGIN));

/** Right of the cell, else left of it. A phone has room for neither, so there it goes below or above. */
function place() {
  const { offsetWidth: width, offsetHeight: height, style } = card.value!;
  const box = props.anchor.getBoundingClientRect();
  const { clientWidth, clientHeight } = document.documentElement;
  let left = box.right + GAP;
  let top = box.top;
  if (left + width > clientWidth - MARGIN) left = box.left - GAP - width;
  if (left < MARGIN) {
    left = box.left + (box.width - width) / 2;
    top = box.bottom + GAP + height > clientHeight - MARGIN ? box.top - GAP - height : box.bottom + GAP;
  }
  style.left = `${clamp(left, clientWidth - width)}px`;
  style.top = `${clamp(top, clientHeight - height)}px`;
}
onMounted(() => {
  // The top layer, because the calendar cuts off whatever leaves its panel.
  card.value!.showPopover();
  place();
  window.addEventListener('scroll', place, true);
  window.addEventListener('resize', place);
});
onUnmounted(() => {
  window.removeEventListener('scroll', place, true);
  window.removeEventListener('resize', place);
});
</script>

<template>
  <div
    ref="card" popover="manual" role="tooltip"
    class="day-tooltip pointer-events-none inset-auto m-0 w-[min(300px,calc(100vw-24px))] rounded-xl border border-line bg-surface p-0 text-ink shadow-menu"
  >
    <div class="flex items-baseline justify-between gap-3 border-b border-line bg-head px-3.5 py-2.5">
      <b class="text-base first-letter:uppercase">{{ dayTitle() }}</b>
      <span class="shrink-0 text-xs text-muted">{{ t('{count} sự kiện', { count: activities.length }) }}</span>
    </div>
    <ul class="px-3.5">
      <li v-for="activity in activities.slice(0, SHOWN)" :key="activity.id" class="border-b border-row py-2.5 last:border-0">
        <div class="flex items-center justify-between gap-2">
          <span class="text-sm text-muted tabular-nums">{{ timeOf(activity) }}</span>
          <StatusPill kind="activity" :value="activity.display" class="shrink-0" />
        </div>
        <p class="mt-1 line-clamp-2 text-base leading-snug font-semibold">{{ activity.title }}</p>
        <p class="mt-0.5 text-sm leading-snug text-muted">{{ [activity.groupName, activity.location].filter(Boolean).join(' · ') }}</p>
      </li>
    </ul>
    <p v-if="activities.length > SHOWN" class="border-t border-row px-3.5 py-2 text-sm font-semibold text-muted">{{ t('+{count} sự kiện', { count: activities.length - SHOWN }) }}</p>
  </div>
</template>

<style scoped>
/* The short delay keeps cards from flashing while the pointer crosses the calendar. */
.day-tooltip { animation: day-tooltip-in 120ms ease-out 90ms both; }
@keyframes day-tooltip-in { from { opacity: 0; } }
</style>
