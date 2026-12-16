<script setup lang="ts" generic="T extends string">
import { t, type Label } from '@/lib/i18n';

defineProps<{ tabs: { value: T; label: Label }[] }>();
const model = defineModel<T>({ required: true });
</script>

<template>
  <div class="mb-4 flex gap-1.5 overflow-x-auto pb-0.5" role="tablist">
    <button
      v-for="tab in tabs"
      :key="tab.value"
      type="button"
      role="tab"
      :aria-selected="tab.value === model"
      class="shrink-0 rounded-xl border px-3.5 py-2.5 text-base font-[750] transition-colors"
      :class="tab.value === model ? 'border-brand bg-brand text-white' : 'border-line bg-surface text-neutral-ink hover:border-hover-line hover:bg-hover'"
      @click="model = tab.value"
    >
      {{ t(tab.label) }}
    </button>
  </div>
</template>
