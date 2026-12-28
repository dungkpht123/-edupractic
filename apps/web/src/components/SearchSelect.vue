<script setup lang="ts" generic="T extends string">
import { ChevronDown } from '@lucide/vue';
import { computed, useId, useTemplateRef } from 'vue';
import { useMenu } from '@/composables/useMenu';
import { t, type Label } from '@/lib/i18n';
import OptionPanel from './OptionPanel.vue';

/** The select of every form. */
const props = defineProps<{
  options: { value: T; label: string }[];
  /** Shown while nothing is chosen. It is also the empty choice, unless the field is required. */
  placeholder?: Label;
  required?: boolean;
  disabled?: boolean;
}>();
const value = defineModel<T | ''>({ required: true });
const emit = defineEmits<{ change: [] }>();

const open = useMenu();
const panelId = useId();
const toggle = useTemplateRef('toggle');
const chosen = computed(() => props.options.find((option) => option.value === value.value)?.label);
const emptyLabel = computed(() => (props.placeholder ? t(props.placeholder) : ''));
const choices = computed<{ value: T | ''; label: string }[]>(() =>
  props.placeholder && !props.required ? [{ value: '', label: emptyLabel.value }, ...props.options] : props.options);

function close() {
  open.value = false;
  toggle.value?.focus({ preventScroll: true });
}
function choose(next: T | '') {
  const changed = next !== value.value;
  value.value = next;
  if (changed) emit('change');
  close();
}
function escape(event: KeyboardEvent) {
  if (!open.value) return;
  event.preventDefault(); // or the dialog around it closes too
  event.stopPropagation();
  close();
}
function leave(event: FocusEvent) {
  if (event.relatedTarget instanceof Node && !(event.currentTarget as HTMLElement).contains(event.relatedTarget)) open.value = false;
}
</script>

<template>
  <div ref="menu" class="relative min-w-0" @keydown.esc="escape" @focusout="leave">
    <button
      ref="toggle" type="button" role="combobox" class="input flex! items-center gap-2 text-left" :disabled="disabled" :title="chosen"
      aria-haspopup="listbox" :aria-expanded="open" :aria-controls="open ? panelId : undefined" :aria-required="required"
      @click="open = !open" @keydown.down.prevent="open = true"
    >
      <span class="min-w-0 flex-1 truncate" :class="{ 'text-muted': !chosen }">{{ chosen ?? emptyLabel }}</span>
      <ChevronDown :size="16" class="shrink-0 text-muted transition-transform" :class="{ 'rotate-180': open }" aria-hidden="true" />
    </button>
    <!-- Carries the value for the browser's own "required" check. -->
    <select v-if="required" class="pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-0" required tabindex="-1" aria-hidden="true" :value="value" :disabled="disabled" @keydown.down.prevent="open = true">
      <option value="" />
      <option v-if="value" :value="value" />
    </select>
    <OptionPanel v-if="open && toggle" :id="panelId" :options="choices" :value="value" :anchor="toggle" @choose="choose" />
  </div>
</template>
