<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue';
import { computed, ref } from 'vue';
import type { ActivityRow } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import StatusPill from '@/components/StatusPill.vue';
import { dayOf, formatDate, formatTime } from '@/lib/format';
import { t } from '@/lib/i18n';

const props = defineProps<{ activities: ActivityRow[] }>();

const weekdayLabels = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'] as const;
const parts = [
  { key: 'morning', label: 'Buổi sáng', start: 0, end: 12 },
  { key: 'afternoon', label: 'Buổi chiều', start: 12, end: 18 },
  { key: 'evening', label: 'Buổi tối', start: 18, end: 24 },
] as const;
type DayPart = (typeof parts)[number];

function shiftDay(day: string, amount: number) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

function mondayOf(day: string) {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return shiftDay(day, -((weekday + 6) % 7));
}

const today = computed(() => dayOf(new Date()));
const weekStart = ref(mondayOf(today.value));
const weekDays = computed(() =>
  weekdayLabels.map((label, index) => {
    const date = shiftDay(weekStart.value, index);
    return { date, label, today: date === today.value };
  }),
);
const weekRange = computed(() => `${formatDate(`${weekStart.value}T12:00:00+07:00`)} – ${formatDate(`${weekDays.value[6]!.date}T12:00:00+07:00`)}`);
const eventsByPart = computed(() => {
  const grouped = new Map<string, ActivityRow[]>();
  for (const activity of props.activities) {
    const day = dayOf(activity.startAt);
    const hour = Number(formatTime(activity.startAt).slice(0, 2));
    const part = parts.find((item) => hour >= item.start && hour < item.end)!;
    const key = `${day}:${part.key}`;
    grouped.set(key, [...(grouped.get(key) ?? []), activity]);
  }
  for (const events of grouped.values()) events.sort((left, right) => left.startAt.localeCompare(right.startAt));
  return grouped;
});

function eventsFor(day: string, part: DayPart) {
  return eventsByPart.value.get(`${day}:${part.key}`) ?? [];
}
</script>

<template>
  <section class="mb-[17px] overflow-hidden rounded-panel border border-line bg-surface shadow-panel">
    <header class="flex flex-wrap items-center gap-2 border-b border-line px-3 py-3 tablet:px-4">
      <BaseButton variant="gray" :aria-label="t('Tuần trước')" @click="weekStart = shiftDay(weekStart, -7)"><ChevronLeft :size="16" /></BaseButton>
      <BaseButton variant="light" @click="weekStart = mondayOf(today)">{{ t('Tuần này') }}</BaseButton>
      <BaseButton variant="gray" :aria-label="t('Tuần sau')" @click="weekStart = shiftDay(weekStart, 7)"><ChevronRight :size="16" /></BaseButton>
      <span class="ml-1 font-bold tabular-nums">{{ weekRange }}</span>
    </header>

    <div class="overflow-x-auto">
      <div class="grid min-w-[980px] grid-cols-7">
        <article v-for="day in weekDays" :key="day.date" class="min-w-0 border-r border-line last:border-r-0">
          <header class="flex items-center justify-between gap-2 border-b border-line bg-head px-2.5 py-3">
            <span :class="day.today ? 'font-bold text-danger-ink' : 'text-muted'">{{ t(day.label) }}</span>
            <span class="font-bold tabular-nums" :class="day.today ? 'text-danger-ink' : ''">{{ formatDate(day.date + 'T12:00:00+07:00').slice(0, 5) }}</span>
          </header>
          <div class="space-y-3 p-2">
            <section v-for="part in parts" :key="part.key">
              <h3 class="mb-1.5 px-0.5 text-xs font-bold tracking-wide text-muted uppercase">{{ t(part.label) }}</h3>
              <div v-if="eventsFor(day.date, part).length" class="space-y-1.5">
                <article v-for="activity in eventsFor(day.date, part)" :key="activity.id" class="rounded-control border border-line bg-canvas p-2">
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
  </section>
</template>
