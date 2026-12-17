<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue';
import { computed, ref, shallowRef, useId } from 'vue';
import type { ActivityRow } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import StatusPill from '@/components/StatusPill.vue';
import { dayOf, formatDate, formatTime } from '@/lib/format';
import { locale, t } from '@/lib/i18n';
import DayTooltip from './DayTooltip.vue';

const props = defineProps<{ activities: ActivityRow[] }>();

const weekdayLabels = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'] as const;
const weekdayShortLabels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;
const parts = [
  { key: 'morning', label: 'Buổi sáng', start: 0, end: 12 },
  { key: 'afternoon', label: 'Buổi chiều', start: 12, end: 18 },
  { key: 'evening', label: 'Buổi tối', start: 18, end: 24 },
] as const;
type DayPart = (typeof parts)[number];
type CalendarView = 'week' | 'month' | 'year';

function shiftDay(day: string, amount: number) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

function mondayOf(day: string) {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return shiftDay(day, -((weekday + 6) % 7));
}

function daysForMonth(firstDay: string) {
  const first = new Date(`${firstDay}T00:00:00Z`);
  const offset = (first.getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const cellCount = Math.ceil((offset + daysInMonth) / 7) * 7;
  return Array.from({ length: cellCount }, (_, index) => shiftDay(firstDay, index - offset));
}

function shiftMonth(day: string, amount: number) {
  const date = new Date(`${day.slice(0, 7)}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + amount);
  return date.toISOString().slice(0, 10);
}

function shiftYear(day: string, amount: number) {
  const date = new Date(`${day.slice(0, 7)}-01T00:00:00Z`);
  date.setUTCFullYear(date.getUTCFullYear() + amount);
  return date.toISOString().slice(0, 10);
}

const today = computed(() => dayOf(new Date()));
const anchorDay = ref(today.value);
const view = ref<CalendarView>('week');
const weekDays = computed(() =>
  weekdayLabels.map((label, index) => {
    const date = shiftDay(mondayOf(anchorDay.value), index);
    return { date, label, today: date === today.value };
  }),
);
const monthStart = computed(() => `${anchorDay.value.slice(0, 7)}-01`);
const monthDays = computed(() => daysForMonth(monthStart.value));
const selectedYear = computed(() => Number(anchorDay.value.slice(0, 4)));
const monthTitle = computed(() =>
  new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(`${monthStart.value}T12:00:00+07:00`)),
);
const yearTitle = computed(() => String(selectedYear.value));
const weekRange = computed(() => `${formatDate(`${weekDays.value[0]!.date}T12:00:00+07:00`)} – ${formatDate(`${weekDays.value[6]!.date}T12:00:00+07:00`)}`);
const heading = computed(() => (view.value === 'week' ? weekRange.value : view.value === 'month' ? monthTitle.value : yearTitle.value));
const resetLabel = computed(() => (view.value === 'week' ? 'Tuần này' : view.value === 'month' ? 'Tháng này' : 'Năm nay'));
const eventsByDay = computed(() => {
  const grouped = new Map<string, ActivityRow[]>();
  for (const activity of props.activities) {
    const day = dayOf(activity.startAt);
    grouped.set(day, [...(grouped.get(day) ?? []), activity]);
  }
  for (const events of grouped.values()) events.sort((left, right) => left.startAt.localeCompare(right.startAt));
  return grouped;
});
const yearMonths = computed(() =>
  Array.from({ length: 12 }, (_, month) => {
    const firstDay = `${selectedYear.value}-${String(month + 1).padStart(2, '0')}-01`;
    return {
      firstDay,
      label: new Intl.DateTimeFormat(locale(), { month: 'long', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(`${firstDay}T12:00:00+07:00`)),
      days: daysForMonth(firstDay),
    };
  }),
);

function eventsFor(day: string) {
  return eventsByDay.value.get(day) ?? [];
}

/** The day whose card is open, and the cell it belongs to. */
const tip = shallowRef<{ day: string; anchor: HTMLElement } | null>(null);
const tipId = useId();
const hideTip = () => { tip.value = null; };

/** Only a day with events has a card. It opens on hover, and on focus for the keyboard and for touch. */
function tipFor(day: string) {
  if (!eventsFor(day).length) return {};
  const show = (event: Event) => { tip.value = { day, anchor: event.currentTarget as HTMLElement }; };
  return {
    tabindex: 0, 'aria-describedby': tip.value?.day === day ? tipId : undefined,
    onMouseenter: show, onMouseleave: hideTip, onFocus: show, onBlur: hideTip,
    onKeydown: (event: KeyboardEvent) => { if (event.key === 'Escape') hideTip(); },
  };
}

function eventsForPart(day: string, part: DayPart) {
  return eventsFor(day).filter((activity) => {
    const hour = Number(formatTime(activity.startAt).slice(0, 2));
    return hour >= part.start && hour < part.end;
  });
}

function movePeriod(amount: number) {
  anchorDay.value = view.value === 'week'
    ? shiftDay(anchorDay.value, amount * 7)
    : view.value === 'month'
      ? shiftMonth(anchorDay.value, amount)
      : shiftYear(anchorDay.value, amount);
}

function openMonth(firstDay: string) {
  anchorDay.value = firstDay;
  view.value = 'month';
}

function monthDayTone(day: string) {
  return eventsFor(day).some((activity) => activity.display === 'ONGOING')
    ? 'bg-brand'
    : eventsFor(day).some((activity) => activity.display === 'OVERDUE')
      ? 'bg-accent'
      : 'bg-neutral-ink';
}
</script>

<template>
  <section class="mb-[17px] overflow-hidden rounded-panel border border-line bg-surface shadow-panel">
    <header class="flex flex-wrap items-center gap-2 border-b border-line px-3 py-3 tablet:px-4">
      <BaseButton variant="gray" :aria-label="t('Kỳ trước')" @click="movePeriod(-1)"><ChevronLeft :size="16" /></BaseButton>
      <BaseButton variant="light" @click="anchorDay = today">{{ t(resetLabel) }}</BaseButton>
      <BaseButton variant="gray" :aria-label="t('Kỳ sau')" @click="movePeriod(1)"><ChevronRight :size="16" /></BaseButton>
      <span class="ml-1 min-w-32 font-bold tabular-nums">{{ heading }}</span>
      <div class="ml-auto flex gap-1">
        <BaseButton :variant="view === 'week' ? 'light' : 'gray'" @click="view = 'week'">{{ t('Tuần') }}</BaseButton>
        <BaseButton :variant="view === 'month' ? 'light' : 'gray'" @click="view = 'month'">{{ t('Tháng') }}</BaseButton>
        <BaseButton :variant="view === 'year' ? 'light' : 'gray'" @click="view = 'year'">{{ t('Năm') }}</BaseButton>
      </div>
    </header>

    <div v-if="view === 'week'" class="overflow-x-auto">
      <div class="grid min-w-[980px] grid-cols-7">
        <article v-for="day in weekDays" :key="day.date" class="min-w-0 border-r border-line last:border-r-0">
          <header class="flex items-center justify-between gap-2 border-b border-line bg-head px-2.5 py-3">
            <span :class="day.today ? 'font-bold text-danger-ink' : 'text-muted'">{{ t(day.label) }}</span>
            <span class="font-bold tabular-nums" :class="day.today ? 'text-danger-ink' : ''">{{ formatDate(day.date + 'T12:00:00+07:00').slice(0, 5) }}</span>
          </header>
          <div class="space-y-3 p-2">
            <section v-for="part in parts" :key="part.key">
              <h3 class="mb-1.5 px-0.5 text-xs font-bold tracking-wide text-muted uppercase">{{ t(part.label) }}</h3>
              <div v-if="eventsForPart(day.date, part).length" class="space-y-1.5">
                <article v-for="activity in eventsForPart(day.date, part)" :key="activity.id" class="rounded-control border border-line bg-canvas p-2">
                  <div class="mb-1.5 flex flex-wrap items-start justify-between gap-1">
                    <span class="text-xs font-semibold tabular-nums">{{ formatTime(activity.startAt) }}–{{ formatTime(activity.endAt) }}</span>
                    <StatusPill kind="activity" :value="activity.display" />
                  </div>
                  <p class="line-clamp-2 font-semibold leading-snug">{{ activity.title }}</p>
                  <p class="mt-1 text-xs text-muted">{{ activity.groupName }}</p>
                  <p v-if="activity.location" class="mt-1 truncate text-xs text-muted">{{ activity.location }}</p>
                </article>
              </div>
              <div v-else class="grid min-h-[72px] place-items-center rounded-control border border-dashed border-line text-sm text-muted">
                {{ t('Trống') }}
              </div>
            </section>
          </div>
        </article>
      </div>
    </div>

    <div v-else-if="view === 'month'" class="overflow-x-auto">
      <div class="min-w-[980px]">
        <div class="grid grid-cols-7 border-b border-line bg-head">
          <div v-for="label in weekdayLabels" :key="label" class="px-2 py-2.5 text-center text-xs font-bold text-muted">{{ t(label) }}</div>
        </div>
        <div class="grid grid-cols-7">
          <article
            v-for="day in monthDays"
            :key="day"
            v-bind="tipFor(day)"
            class="min-h-32 min-w-0 border-b border-r border-line p-2 -outline-offset-2 last:border-r-0"
            :class="[day.slice(0, 7) === monthStart.slice(0, 7) ? '' : 'bg-canvas/50', eventsFor(day).length ? 'hover:bg-hover' : '']"
          >
            <header class="mb-1.5 flex items-center justify-between gap-1">
              <span class="grid size-7 place-items-center rounded-full text-sm font-bold tabular-nums" :class="day === today ? 'bg-brand text-white' : day.slice(0, 7) === monthStart.slice(0, 7) ? '' : 'text-muted'">
                {{ Number(day.slice(-2)) }}
              </span>
              <span v-if="eventsFor(day).length" class="text-2xs text-muted">{{ eventsFor(day).length }}</span>
            </header>
            <div class="space-y-1">
              <article v-for="activity in eventsFor(day).slice(0, 3)" :key="activity.id" class="rounded border border-line bg-surface px-1.5 py-1">
                <div class="flex items-center gap-1">
                  <span class="shrink-0 text-2xs font-semibold tabular-nums">{{ formatTime(activity.startAt) }}</span>
                  <span class="truncate text-xs font-semibold">{{ activity.title }}</span>
                </div>
                <StatusPill kind="activity" :value="activity.display" />
              </article>
              <p v-if="eventsFor(day).length > 3" class="px-1 text-2xs font-semibold text-muted">{{ t('+{count} sự kiện', { count: eventsFor(day).length - 3 }) }}</p>
            </div>
          </article>
        </div>
      </div>
    </div>

    <div v-else class="grid gap-3 p-3 tablet:grid-cols-2 desktop:grid-cols-3 tablet:p-4">
      <section v-for="month in yearMonths" :key="month.firstDay" class="rounded-control border border-line bg-canvas p-3">
        <button type="button" class="mb-2 font-bold capitalize text-brand-ink hover:underline" @click="openMonth(month.firstDay)">{{ month.label }}</button>
        <div class="grid grid-cols-7 gap-y-1 text-center">
          <span v-for="label in weekdayShortLabels" :key="label" class="text-2xs font-semibold text-muted">{{ t(label) }}</span>
          <span v-for="day in month.days" :key="day" v-bind="tipFor(day)" class="relative mx-auto grid size-6 cursor-default place-items-center rounded-full text-xs tabular-nums" :class="[day.slice(0, 7) === month.firstDay.slice(0, 7) ? '' : 'text-muted/50', day === today ? 'bg-brand font-bold text-white' : eventsFor(day).length ? 'hover:bg-brand-soft' : '']">
            {{ Number(day.slice(-2)) }}
            <span v-if="eventsFor(day).length && day !== today" class="absolute bottom-0.5 size-1 rounded-full" :class="monthDayTone(day)" />
          </span>
        </div>
      </section>
    </div>
    <DayTooltip v-if="tip" :id="tipId" :key="tip.day" :day="tip.day" :activities="eventsFor(tip.day)" :anchor="tip.anchor" />
  </section>
</template>
