<script setup lang="ts" generic="T extends string">
import type { Component } from 'vue';

/** Two or three views of the same page, joined into one control. */
defineProps<{ options: { value: T; label: string; icon?: Component }[]; modelValue: T }>();
const emit = defineEmits<{ 'update:modelValue': [value: T] }>();
</script>

<template>
  <div role="group" class="inline-flex min-h-10 shrink-0 gap-1 rounded-control border border-line bg-neutral p-1">
    <button
      v-for="option in options" :key="option.value" type="button" :aria-pressed="option.value === modelValue"
      class="inline-flex items-center justify-center gap-1.5 rounded-lg px-3 text-base font-semibold whitespace-nowrap text-muted transition-colors hover:text-ink aria-pressed:bg-surface aria-pressed:text-brand-ink aria-pressed:shadow-xs"
      @click="emit('update:modelValue', option.value)"
    ><component :is="option.icon" v-if="option.icon" :size="15" aria-hidden="true" />{{ option.label }}</button>
  </div>
</template>
