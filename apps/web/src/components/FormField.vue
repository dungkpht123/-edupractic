<script setup lang="ts">
import { t, type Label } from '@/lib/i18n';

defineProps<{ label: Label; hint?: Label; full?: boolean; optional?: boolean }>();
</script>

<template>
  <label class="form-field block min-w-0" :class="{ 'tablet:col-span-2': full }">
    <span class="mb-1.5 block text-base leading-snug font-semibold text-ink">
      {{ t(label) }}<span v-if="optional" class="text-sm font-normal text-muted"> ({{ t('không bắt buộc') }})</span>
    </span>
    <slot />
    <span v-if="hint" class="mt-1.5 block text-sm leading-relaxed text-muted">{{ t(hint) }}</span>
  </label>
</template>
