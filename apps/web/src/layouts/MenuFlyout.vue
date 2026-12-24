<script setup lang="ts">
import { ChevronDown, ChevronLeft } from '@lucide/vue';
import type { Component } from 'vue';

/** A row of the user menu that opens a panel to its left, or below it on a phone. */
defineProps<{ icon: Component; label: string; wide?: boolean }>();
const expanded = defineModel<boolean>({ required: true });
</script>

<template>
  <div class="tablet:relative">
    <button
      type="button"
      class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-base hover:bg-canvas"
      :class="{ 'bg-canvas': expanded }"
      :aria-expanded="expanded"
      @click="expanded = !expanded"
    >
      <component :is="icon" :size="16" aria-hidden="true" /><span class="flex-1">{{ label }}</span>
      <slot name="value" />
      <ChevronLeft :size="15" class="text-muted max-tablet:hidden" aria-hidden="true" />
      <ChevronDown :size="15" class="text-muted transition-transform tablet:hidden" :class="{ 'rotate-180': expanded }" aria-hidden="true" />
    </button>
    <div
      v-if="expanded"
      class="max-tablet:mb-1.5 max-tablet:border-b max-tablet:border-line max-tablet:pb-1.5 tablet:absolute tablet:-top-[7px] tablet:right-full tablet:mr-[13px] tablet:rounded-xl tablet:border tablet:border-line tablet:bg-surface tablet:p-1.5 tablet:shadow-menu"
      :class="wide ? 'tablet:w-[360px]' : 'tablet:w-48'"
    >
      <slot />
    </div>
  </div>
</template>
