<script setup lang="ts">
import { computed } from 'vue';

/** A+ and A stand out, F warns, the rest stay quiet. The letter itself carries the meaning, not the color. */
const props = defineProps<{ letter: string }>();
const tone = computed(() => (props.letter.startsWith('A') ? 'bg-brand-soft text-brand-ink' : props.letter === 'F' ? 'bg-accent-soft text-accent-ink' : 'bg-neutral text-neutral-ink'));
</script>

<template>
  <span class="inline-block min-w-9 rounded-lg px-2 py-0.5 text-center text-sm font-extrabold" :class="tone">{{ letter }}</span>
</template>
