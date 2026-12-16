<script setup lang="ts">
import { t, type Label } from '@/lib/i18n';

defineProps<{ items: { label: Label; value: string | number | null | undefined; full?: boolean }[] }>();
</script>

<template>
  <dl class="grid gap-x-6 gap-y-4 tablet:grid-cols-2 desktop:grid-cols-3">
    <div v-for="item in items" :key="item.label" class="min-w-0" :class="{ 'col-span-full': item.full }">
      <dt class="mb-1 text-xs font-[750] text-muted">{{ t(item.label) }}</dt>
      <dd class="text-base leading-relaxed break-words whitespace-pre-line">{{ item.value || item.value === 0 ? item.value : '—' }}</dd>
    </div>
  </dl>
</template>
