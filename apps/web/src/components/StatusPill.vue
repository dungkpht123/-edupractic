<script setup lang="ts">
import { statusLabel, statusTone, type StatusKind, type Tone } from '@/lib/labels';

defineProps<{ kind: StatusKind; value: string }>();
const tones: Record<Tone, string> = {
  green: 'bg-brand-soft text-brand-ink',
  orange: 'bg-accent-soft text-accent-ink',
  gray: 'bg-neutral text-neutral-ink',
};
</script>

<template>
  <span class="inline-block rounded-[20px] px-[9px] py-1.5 text-2xs font-[750] whitespace-nowrap" :class="tones[statusTone(kind, value)]">{{ statusLabel(kind, value) }}</span>
</template>
