<script setup lang="ts">
import { LoaderCircle } from '@lucide/vue';

withDefaults(defineProps<{ variant?: 'primary' | 'light' | 'gray' | 'danger'; size?: 'md' | 'sm'; type?: 'button' | 'submit'; pending?: boolean; disabled?: boolean }>(), {
  variant: 'primary', size: 'md', type: 'button',
});
const variants = {
  primary: 'bg-brand text-white enabled:hover:bg-brand-hover',
  light: 'bg-brand-soft text-brand-ink enabled:hover:bg-brand-soft-hover',
  gray: 'bg-neutral text-neutral-ink enabled:hover:bg-neutral-hover',
  danger: 'bg-danger text-white enabled:hover:bg-danger-hover',
};
</script>

<template>
  <button
    :type="type"
    :disabled="disabled || pending"
    class="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-control font-semibold whitespace-nowrap transition-colors"
    :class="[variants[variant], size === 'sm' ? 'min-h-8 px-2.5 text-sm' : 'min-h-10 px-3.5 text-md']"
  >
    <LoaderCircle v-if="pending" :size="15" class="animate-spin" aria-hidden="true" />
    <slot />
  </button>
</template>
