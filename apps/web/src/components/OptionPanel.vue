<script setup lang="ts" generic="T extends string">
import { Check } from '@lucide/vue';
import { computed, onMounted, onUnmounted, ref, useTemplateRef } from 'vue';
import { t } from '@/lib/i18n';
import { plainText } from '@/lib/search';
import SearchInput from './SearchInput.vue';

/** The list that drops down under a select: a search box when it is long, then the choices, which scroll on their own. */
const props = defineProps<{ id: string; options: { value: T; label: string }[]; value: T; anchor: HTMLElement; minWidth?: number }>();
const emit = defineEmits<{ choose: [value: T] }>();

const panel = useTemplateRef('panel');
const query = ref('');
const matches = computed(() => {
  const term = plainText(query.value.trim());
  return term ? props.options.filter((option) => plainText(option.label).includes(term)) : props.options;
});

/** Enter in the search box. Clearing the box commits too, with nothing typed. */
function chooseFirst() {
  if (query.value.trim() && matches.value[0]) emit('choose', matches.value[0].value);
}
function step(direction: number) {
  const buttons = [...panel.value!.querySelectorAll<HTMLButtonElement>('[role=option]')];
  const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
  buttons[i < 0 ? (direction > 0 ? 0 : buttons.length - 1) : (i + direction + buttons.length) % buttons.length]?.focus();
}
/** A press on free space or the scrollbar must not take the focus out of the panel, which would close it. */
function keepFocus(event: MouseEvent) {
  if (!(event.target instanceof HTMLInputElement)) event.preventDefault();
}

const HEIGHT = 320;
const GAP = 4;
const dialog = props.anchor.closest('dialog');
let lifted = 0;
/** What the on-screen keyboard leaves free. */
const visibleBottom = () => (window.visualViewport ? window.visualViewport.offsetTop + window.visualViewport.height : window.innerHeight);

/** The panel lies in the top layer, so a dialog cannot cut it off. */
function place() {
  if (!panel.value) return;
  const box = props.anchor.getBoundingClientRect();
  const width = Math.min(Math.max(box.width, props.minWidth ?? 0), window.innerWidth - 28);
  Object.assign(panel.value.style, {
    left: `${Math.min(box.left, window.innerWidth - 14 - width)}px`, top: `${box.bottom + GAP}px`, width: `${width}px`,
    maxHeight: `${Math.max(150, Math.min(HEIGHT, visibleBottom() - box.bottom - GAP - 10))}px`,
  });
}
/** The panel always opens downwards. When the space below is short, the dialog or the page moves up. */
function makeRoom() {
  if (!panel.value) return;
  const box = props.anchor.getBoundingClientRect();
  const missing = box.bottom + lifted + GAP + 10 + Math.min(HEIGHT, panel.value.scrollHeight) - visibleBottom();
  if (dialog) {
    lifted = Math.max(0, Math.min(missing, box.top + lifted - 40));
    dialog.style.translate = lifted ? `0 -${lifted}px` : '';
  } else if (missing > 0) window.scrollBy({ top: Math.min(missing, box.top - 80), behavior: 'instant' });
  place();
}

onMounted(() => {
  panel.value!.showPopover();
  makeRoom();
  window.addEventListener('scroll', place, true);
  window.addEventListener('resize', makeRoom);
  window.visualViewport?.addEventListener('resize', makeRoom);
  const current = panel.value!.querySelector<HTMLElement>('[aria-selected=true]');
  current?.scrollIntoView({ block: 'nearest' });
  // On a touch screen the keyboard would cover the list, so it waits until the search box is touched.
  const search = window.matchMedia('(pointer: coarse)').matches ? null : panel.value!.querySelector<HTMLElement>('input');
  (search ?? current)?.focus({ preventScroll: true });
});
onUnmounted(() => {
  window.removeEventListener('scroll', place, true);
  window.removeEventListener('resize', makeRoom);
  window.visualViewport?.removeEventListener('resize', makeRoom);
  if (dialog) dialog.style.translate = '';
});
</script>

<template>
  <!-- A field label may surround the panel: without "prevent" a click on its free space would press the select. -->
  <div
    ref="panel" popover="manual"
    class="fixed inset-auto m-0 flex flex-col overflow-hidden rounded-control border border-line bg-surface p-0 text-ink shadow-menu"
    @mousedown="keepFocus" @click.prevent @keydown.down.prevent="step(1)" @keydown.up.prevent="step(-1)"
  >
    <div v-if="options.length > 5" class="shrink-0 border-b border-line p-2.5"><SearchInput v-model="query" placeholder="Tìm kiếm..." @commit="chooseFirst" /></div>
    <div :id="id" role="listbox" class="min-h-0 overflow-y-auto overscroll-contain py-1">
      <button
        v-for="option in matches" :key="option.value" type="button" role="option" :aria-selected="option.value === value"
        class="flex min-h-10 w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-base leading-snug hover:bg-neutral focus-visible:-outline-offset-2 aria-selected:bg-brand-soft aria-selected:font-semibold aria-selected:text-brand-ink"
        @click="emit('choose', option.value)"
      >
        <span>{{ option.label }}</span><Check v-if="option.value === value" :size="15" class="shrink-0" aria-hidden="true" />
      </button>
      <p v-if="!matches.length" class="px-3.5 py-3 text-base text-muted">{{ t('Không có kết quả phù hợp.') }}</p>
    </div>
  </div>
</template>
