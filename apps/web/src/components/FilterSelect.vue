<script setup lang="ts">
import { CalendarDays, Check, ChevronDown, CircleDot, GraduationCap, ListFilter, School, UsersRound } from '@lucide/vue';
import { computed, nextTick, ref, useId, useTemplateRef, watch } from 'vue';
import { useMenu } from '@/composables/useMenu';
import { t, type Label } from '@/lib/i18n';
import SearchInput from './SearchInput.vue';

const props = defineProps<{ label: Label; modelValue: string; options: { value: string; label: string }[] }>();
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
const icons: Partial<Record<Label, typeof ListFilter>> = {
  'Tất cả vai trò': UsersRound, 'Tất cả nhóm': UsersRound, 'Tất cả trạng thái': CircleDot,
  'Tất cả tình trạng': CircleDot, 'Tất cả cơ sở': School, 'Tất cả năm học': CalendarDays,
  'Tất cả học kỳ': CalendarDays, 'Tất cả các lớp': GraduationCap, 'Tất cả ngành': GraduationCap,
};
const open = useMenu();
const panelId = useId();
const toggle = useTemplateRef('toggle');
const panel = useTemplateRef('panel');
const query = ref('');
const current = computed(() => props.options.find(o => o.value === props.modelValue)?.label || t(props.label));
const normalize = (text: string) => text.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
const matches = computed(() => {
  const term = normalize(query.value.trim());
  return [{ value: '', label: t(props.label) }, ...props.options].filter(o => normalize(o.label).includes(term));
});

function close() {
  open.value = false;
  toggle.value?.focus({ preventScroll: true });
}
function choose(value: string) {
  emit('update:modelValue', value);
  close();
}
function step(direction: number) {
  const buttons = [...(panel.value?.querySelectorAll<HTMLButtonElement>('[data-option]') ?? [])];
  const i = buttons.findIndex(el => el === document.activeElement);
  buttons[i < 0 ? (direction > 0 ? 0 : buttons.length - 1) : (i + direction + buttons.length) % buttons.length]?.focus();
}
function leave(event: FocusEvent) {
  if (event.relatedTarget instanceof Node && !(event.currentTarget as HTMLElement).contains(event.relatedTarget)) open.value = false;
}
watch(open, async visible => {
  query.value = '';
  if (!visible) return;
  await nextTick();
  const menu = panel.value;
  const button = toggle.value;
  if (!menu || !button) return;
  const box = button.getBoundingClientRect();
  menu.style.left = Math.min(0, document.documentElement.clientWidth - 14 - box.left - menu.offsetWidth) + 'px';
  const above = window.innerHeight - box.bottom < 220 && box.top > window.innerHeight - box.bottom;
  if (above) menu.style.bottom = 'calc(100% + 6px)';
  else menu.style.top = 'calc(100% + 6px)';
  menu.style.maxHeight = Math.min(340, (above ? box.top : window.innerHeight - box.bottom) - 18) + 'px';
  const focus = menu.querySelector<HTMLElement>('input') ?? menu.querySelector<HTMLElement>('[aria-pressed=true]');
  focus?.focus({ preventScroll: true });
  menu.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
});
</script>

<template>
  <div ref="menu" class="filter-select relative min-w-0" @keydown.esc.stop="close" @focusout="leave">
    <button
      ref="toggle" type="button" class="filter-button" :class="{ applied: modelValue }"
      :aria-controls="open ? panelId : undefined" :aria-expanded="open" :title="current"
      :aria-label="modelValue ? t(label) + ' · ' + current : t(label)"
      @click="open = !open" @keydown.down.prevent="open = true"
    >
      <component :is="icons[label] || ListFilter" :size="16" class="shrink-0" aria-hidden="true" />
      <span class="truncate">{{ current }}</span>
      <ChevronDown :size="15" class="ml-auto shrink-0 transition-transform" :class="{ 'rotate-180': open }" aria-hidden="true" />
    </button>
    <div
      v-if="open" :id="panelId" ref="panel" role="group" :aria-label="t(label)"
      class="absolute z-30 flex w-[min(264px,calc(100vw-36px))] flex-col rounded-xl border border-line bg-surface p-1.5 shadow-menu"
      @keydown.down.prevent="step(1)" @keydown.up.prevent="step(-1)"
    >
      <SearchInput v-if="options.length > 7" v-model="query" class="mb-1.5" placeholder="Tìm trong bộ lọc" @commit="matches.length === 1 && choose(matches[0]!.value)" />
      <div class="min-h-0 overflow-y-auto overscroll-contain">
        <button
          v-for="o in matches" :key="o.value" type="button" data-option :aria-pressed="modelValue === o.value"
          class="flex min-h-9 w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-base leading-snug hover:bg-neutral focus-visible:-outline-offset-2 aria-pressed:bg-brand-soft aria-pressed:font-semibold aria-pressed:text-brand-ink"
          @click="choose(o.value)"
        >
          <span>{{ o.label }}</span><Check v-if="modelValue === o.value" :size="15" class="shrink-0" aria-hidden="true" />
        </button>
        <p v-if="!matches.length" class="p-3 text-base text-muted">{{ t('Không có kết quả phù hợp.') }}</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.filter-select { flex: 0 1 auto; max-width: min(238px, 100%); }
.filter-button {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 40px;
  padding-inline: 12px 10px;
  font-size: 13px;
  font-weight: 500;
  background: var(--color-surface);
  border: 1px solid var(--color-field);
  border-radius: var(--radius-control);
  box-shadow: 0 1px 2px rgb(20 50 35 / 0.035);
}
.filter-button svg { color: var(--color-muted); }
.filter-button:hover { border-color: var(--color-field-hover); }
.filter-button[aria-expanded=true] { border-color: var(--color-brand); box-shadow: 0 0 0 3px var(--color-field-ring); }
.applied { background: var(--color-brand-soft); border-color: var(--color-hover-line); color: var(--color-brand-ink); }
.applied svg { color: inherit; }
@container (max-width: 580px) {
  .filter-select { flex: 1 1 135px; max-width: 100%; }
  .filter-button { gap: 5px; padding-inline: 9px; }
}
@container (max-width: 350px) {
  .filter-button svg:first-child { display: none; }
}
</style>
