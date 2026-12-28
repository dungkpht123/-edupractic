<script setup lang="ts">
import { CalendarDays, ChevronDown, CircleDot, GraduationCap, ListFilter, School, UsersRound } from '@lucide/vue';
import { computed, useId, useTemplateRef } from 'vue';
import { useMenu } from '@/composables/useMenu';
import { t, type Label } from '@/lib/i18n';
import OptionPanel from './OptionPanel.vue';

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
const current = computed(() => props.options.find(o => o.value === props.modelValue)?.label || t(props.label));
const choices = computed(() => [{ value: '', label: t(props.label) }, ...props.options]);

function close() {
  open.value = false;
  toggle.value?.focus({ preventScroll: true });
}
function choose(value: string) {
  emit('update:modelValue', value);
  close();
}
function leave(event: FocusEvent) {
  if (event.relatedTarget instanceof Node && !(event.currentTarget as HTMLElement).contains(event.relatedTarget)) open.value = false;
}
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
    <OptionPanel v-if="open && toggle" :id="panelId" :options="choices" :value="modelValue" :anchor="toggle" :min-width="264" @choose="choose" />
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
