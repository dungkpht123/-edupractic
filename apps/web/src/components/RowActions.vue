<script lang="ts">
import type { ButtonIcon } from '@/lib/buttonIcons';

export interface RowAction {
  label: string; icon: ButtonIcon; run: () => unknown;
  /** The next step of the process. It is the filled button. */
  isNext?: boolean;
  isDanger?: boolean; isDisabled?: boolean; isExpanded?: boolean;
}
</script>

<script setup lang="ts">
import { Ellipsis } from '@lucide/vue';
import { computed, onUnmounted, ref, useId, useTemplateRef } from 'vue';
import { buttonIcons } from '@/lib/buttonIcons';
import { t } from '@/lib/i18n';
import BaseButton from './BaseButton.vue';

/** What one row offers: the first action as a button, the others in a menu. An action that takes something away is always in the menu, at its end. */
const props = withDefaults(defineProps<{ actions: (RowAction | false)[]; size?: 'sm' | 'md' }>(), { size: 'sm' });
const offered = computed(() => props.actions.filter((action) => action !== false));
const main = computed(() => offered.value.find((action) => !action.isDanger));
const others = computed(() => offered.value.filter((action) => action !== main.value).sort((a, b) => Number(!!a.isDanger) - Number(!!b.isDanger)));
// A row without a menu keeps its place free where other rows have one, so the buttons stay in line.
const hasMenuColumn = computed(() => props.actions.length > 1);

const menuId = useId();
const more = useTemplateRef('more');
const menu = useTemplateRef('menu');
const place = ref({});
/** The menu lies in the top layer, so the scrolling table cannot cut it off. Near the bottom it opens upwards. */
function onToggle(event: Event) {
  const isOpening = (event as ToggleEvent).newState === 'open';
  window[isOpening ? 'addEventListener' : 'removeEventListener']('scroll', close, true);
  if (!isOpening) return;
  const box = more.value!.getBoundingClientRect();
  const right = `${document.documentElement.clientWidth - box.right}px`;
  const height = others.value.length * 40 + 24;
  place.value = box.bottom + height > window.innerHeight ? { right, bottom: `${window.innerHeight - box.top + 4}px` } : { right, top: `${box.bottom + 4}px` };
}
const close = () => menu.value?.hidePopover();
onUnmounted(() => window.removeEventListener('scroll', close, true));
function choose(action: RowAction) {
  close();
  action.run();
}
</script>

<template>
  <div v-if="offered.length" class="flex items-center justify-end gap-1.5">
    <BaseButton
      v-if="main" class="flex-1" :icon="main.icon" :size="size" :variant="main.isNext ? 'primary' : 'light'"
      :disabled="main.isDisabled" :aria-expanded="main.isExpanded" @click="main.run()"
    >{{ main.label }}</BaseButton>
    <template v-if="others.length">
      <button
        ref="more" type="button" :popovertarget="menuId" :aria-label="t('Thao tác khác')" :title="t('Thao tác khác')"
        class="grid shrink-0 place-items-center rounded-control border border-line bg-surface text-muted transition-colors hover:border-field-hover hover:text-ink"
        :class="size === 'sm' ? 'size-8 pointer-coarse:size-10' : 'size-10'"
      ><Ellipsis :size="17" aria-hidden="true" /></button>
      <div :id="menuId" ref="menu" popover class="fixed inset-auto m-0 min-w-48 rounded-xl border border-line bg-surface p-1.5 text-ink shadow-menu" :style="place" @beforetoggle="onToggle">
        <button
          v-for="(action, index) in others" :key="action.label" type="button" :disabled="action.isDisabled"
          class="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 text-left text-base font-semibold whitespace-nowrap"
          :class="[action.isDanger ? 'text-danger-ink enabled:hover:bg-danger-soft' : 'enabled:hover:bg-hover', { 'mt-1 border-t border-line': action.isDanger && index > 0 && !others[index - 1]!.isDanger }]"
          @click="choose(action)"
        ><component :is="buttonIcons[action.icon]" :size="16" class="shrink-0" aria-hidden="true" />{{ action.label }}</button>
      </div>
    </template>
    <span v-else-if="hasMenuColumn" class="w-8 shrink-0 pointer-coarse:w-10 [table:not(:has([popovertarget]))_&]:hidden" aria-hidden="true" />
  </div>
  <span v-else class="block text-center text-muted">—</span>
</template>
