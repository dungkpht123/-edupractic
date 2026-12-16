<script setup lang="ts">
import { onMounted, useId, useTemplateRef } from 'vue';

const props = defineProps<{ title: string; wide?: boolean; /** Clicking outside would lose what was typed. */ keepOpen?: boolean }>();
const emit = defineEmits<{ close: [] }>();

// The native dialog traps focus, closes on Escape and gives focus back to the button that opened it.
const dialog = useTemplateRef('dialog');
const titleId = useId();
onMounted(() => dialog.value!.showModal());

function onBackdrop(event: MouseEvent) {
  if (event.target === dialog.value && !props.keepOpen) emit('close');
}

const pickerTypes = new Set(['date', 'datetime-local', 'month', 'time', 'week']);

/** Chrome does not open the native calendar from the glyph while the field sits in a dialog. */
function openPicker(event: PointerEvent) {
  if (event.button !== 0) return;
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || input.disabled || input.readOnly || !pickerTypes.has(input.type)) return;
  if (typeof input.showPicker !== 'function') return;
  const box = input.getBoundingClientRect();
  if (event.clientX < box.right - 36) return;
  event.preventDefault();
  const host = event.currentTarget as HTMLDialogElement;
  host.style.overflow = 'visible';
  const restore = () => { host.style.overflow = ''; };
  input.addEventListener('blur', restore, { once: true });
  input.focus({ preventScroll: true });
  try {
    input.showPicker();
  } catch {
    restore();
  }
}
</script>

<template>
  <dialog
    ref="dialog"
    :aria-labelledby="titleId"
    class="m-auto max-h-[90vh] w-[calc(100%-32px)] overflow-auto rounded-panel bg-surface text-ink shadow-float backdrop:bg-[#14231970]"
    :class="wide ? 'max-w-[880px]' : 'max-w-[640px]'"
    @cancel.prevent="emit('close')"
    @mousedown="onBackdrop"
    @pointerdown="openPicker"
  >
    <div class="p-6">
      <h2 :id="titleId" class="mb-4 text-2xl leading-tight font-bold">{{ title }}</h2>
      <slot />
      <div v-if="$slots.actions" class="mt-[17px] flex flex-wrap justify-end gap-2"><slot name="actions" /></div>
    </div>
  </dialog>
</template>
