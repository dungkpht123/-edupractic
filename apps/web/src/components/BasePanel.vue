<script setup lang="ts">
defineProps<{ title?: string; description?: string }>();
</script>

<template>
  <section class="mb-[17px] rounded-panel border border-line bg-surface p-4 shadow-panel tablet:p-[21px]">
    <div v-if="title || $slots.actions" class="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div class="min-w-0">
        <h2 class="text-xl font-bold">{{ title }}</h2>
        <p v-if="description" class="mt-1 text-base leading-relaxed text-muted">{{ description }}</p>
      </div>
      <div v-if="$slots.actions" class="flex flex-wrap items-center gap-2"><slot name="actions" /></div>
    </div>
    <slot />
  </section>
</template>
