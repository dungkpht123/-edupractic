<script setup lang="ts">
import { CalendarDays, Check, ChevronDown, GraduationCap } from '@lucide/vue';
import { nextTick, useId, useTemplateRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { mayLeave } from '@/composables/leave';
import { useMenu } from '@/composables/useMenu';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { t } from '@/lib/i18n';

const { plans, plan, planId, select } = useCurrentPlan();
const route = useRoute();
const router = useRouter();
const open = useMenu();
const listId = useId();
const toggle = useTemplateRef<HTMLButtonElement>('toggle');
const options = useTemplateRef<HTMLDivElement>('options');

watch(open, async (visible) => {
  if (!visible) return;
  await nextTick();
  const selected = options.value?.querySelector<HTMLButtonElement>('[aria-selected="true"]');
  selected?.focus({ preventScroll: true });
  selected?.scrollIntoView({ block: 'nearest' });
});

function close() {
  open.value = false;
  toggle.value?.focus({ preventScroll: true });
}

/** A record on screen belongs to the plan that is left: its page closes, and its id leaves the address. */
const detailPages = ['evaluation-detail', 'students-detail', 'groups-detail'];
async function choose(id: string) {
  close();
  if (id === planId.value || !(await mayLeave())) return;
  if (detailPages.includes(String(route.name))) {
    await router.push({ name: route.meta.page! });
  } else {
    const { thread: _thread, item: _item, activity, open: _open, groupId: _group, requirementId: _requirement, page: _page, search, ...query } = route.query;
    // The schedule searches for the activity it was opened with.
    await router.replace({ query: { ...query, ...(search && !activity ? { search } : {}) } });
  }
  select(id);
}

function step(direction: number) {
  const items = [...(options.value?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [])];
  const current = items.findIndex((item) => item === document.activeElement);
  const selected = items.findIndex((item) => item.getAttribute('aria-selected') === 'true');
  const index = current < 0 ? selected : current;
  items[Math.max(0, Math.min(items.length - 1, index + direction))]?.focus();
}

function leave(event: FocusEvent) {
  if (event.relatedTarget instanceof Node && !(event.currentTarget as HTMLElement).contains(event.relatedTarget)) open.value = false;
}
</script>

<template>
  <div v-if="plans.length" ref="menu" class="relative min-w-0" @keydown.esc.stop="close" @focusout="leave">
    <button
      ref="toggle"
      type="button"
      class="group flex h-[50px] w-full min-w-0 items-center gap-3 rounded-xl border border-line bg-surface px-3 transition-[border-color,box-shadow,background-color] hover:border-hover-line hover:bg-hover focus-visible:outline-2 focus-visible:outline-brand"
      :class="open ? 'border-brand shadow-[0_0_0_3px_var(--color-field-ring)]' : 'shadow-panel'"
      :aria-label="`${t('Đợt kiến tập đang xem')}: ${plan?.name ?? ''}`"
      :aria-controls="open ? listId : undefined"
      :aria-expanded="open"
      aria-haspopup="listbox"
      :title="plan?.name"
      @click="open = !open"
      @keydown.down.prevent="open = true"
    >
      <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-ink transition-colors group-hover:bg-brand-soft-hover">
        <GraduationCap :size="19" aria-hidden="true" />
      </span>
      <span class="min-w-0 flex-1 text-left">
        <span class="block truncate text-md font-bold leading-tight text-ink">{{ plan?.name }}</span>
        <span class="mt-1 block truncate text-xs leading-tight text-muted">{{ plan?.code }} · {{ plan?.academicYear }}</span>
      </span>
      <ChevronDown :size="17" class="shrink-0 text-muted transition-transform duration-150" :class="{ 'rotate-180 text-brand-ink': open }" aria-hidden="true" />
    </button>

    <div
      v-if="open"
      :id="listId"
      ref="options"
      role="listbox"
      :aria-label="t('Đợt kiến tập đang xem')"
      class="absolute left-0 z-40 mt-2 max-h-[min(70vh,420px)] w-full min-w-[min(360px,calc(100vw-28px))] overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-menu"
      @keydown.down.prevent="step(1)"
      @keydown.up.prevent="step(-1)"
      @keydown.home.prevent="options?.querySelector<HTMLButtonElement>('[role=option]')?.focus()"
      @keydown.end.prevent="options?.querySelectorAll<HTMLButtonElement>('[role=option]')?.item(plans.length - 1)?.focus()"
    >
      <button
        v-for="item in plans"
        :key="item.id"
        type="button"
        role="option"
        :aria-selected="planId === item.id"
        class="flex min-h-[58px] w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-hover focus-visible:-outline-offset-2 aria-selected:bg-brand-soft/70"
        @click="choose(item.id)"
      >
        <span class="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-surface text-brand-ink" :class="{ 'border-brand/20 bg-brand-soft': planId === item.id }">
          <CalendarDays :size="17" aria-hidden="true" />
        </span>
        <span class="min-w-0 flex-1">
          <span class="block truncate text-base font-semibold text-ink">{{ item.name }}</span>
          <span class="mt-0.5 block truncate text-xs text-muted">{{ item.code }} · {{ item.academicYear }}</span>
        </span>
        <Check v-if="planId === item.id" :size="17" class="mr-1 shrink-0 text-brand-ink" aria-hidden="true" />
      </button>
    </div>
  </div>
</template>
