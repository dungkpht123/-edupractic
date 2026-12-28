<script setup lang="ts">
import { LoaderCircle } from '@lucide/vue';
import { buttonIcons, type ButtonIcon } from '@/lib/buttonIcons';

withDefaults(defineProps<{ variant?: 'primary' | 'light' | 'gray' | 'danger' | 'dangerLight'; icon?: ButtonIcon; size?: 'md' | 'sm'; type?: 'button' | 'submit'; pending?: boolean; disabled?: boolean }>(), {
  variant: 'primary', size: 'md', type: 'button',
});
const variants = {
  primary: 'bg-brand text-white enabled:hover:bg-brand-hover',
  light: 'bg-brand-soft text-brand-ink enabled:hover:bg-brand-soft-hover',
  gray: 'bg-neutral text-neutral-ink enabled:hover:bg-neutral-hover',
  danger: 'bg-danger text-white enabled:hover:bg-danger-hover',
  /** Opens the question before something is deleted, cancelled or taken away. */
  dangerLight: 'bg-danger-soft text-danger-ink enabled:hover:bg-danger enabled:hover:text-white',
};
</script>

<template>
  <button
    :type="type"
    :disabled="disabled || pending"
    class="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-control font-semibold whitespace-nowrap transition-colors"
    :class="[variants[variant], size === 'sm' ? 'min-h-8 px-2.5 text-sm pointer-coarse:min-h-10' : 'min-h-10 px-3.5 text-md']"
  >
    <LoaderCircle v-if="pending" :size="15" class="animate-spin" aria-hidden="true" />
    <component :is="buttonIcons[icon]" v-else-if="icon" :size="size === 'sm' ? 14 : 16" class="shrink-0" aria-hidden="true" />
    <slot />
  </button>
</template>
