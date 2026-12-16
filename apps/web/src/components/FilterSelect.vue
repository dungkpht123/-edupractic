<script setup lang="ts">
import { t, type Label } from '@/lib/i18n';

defineProps<{ label: Label; modelValue: string; options: { value: string; label: string }[] }>();
defineEmits<{ 'update:modelValue': [value: string] }>();
</script>

<template>
  <select class="input" :aria-label="t(label)" :value="modelValue" @change="$emit('update:modelValue', ($event.target as HTMLSelectElement).value)">
    <option value="">{{ t(label) }}</option>
    <option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option>
  </select>
</template>
