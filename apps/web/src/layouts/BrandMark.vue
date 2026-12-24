<script setup lang="ts">
import { t } from '@/lib/i18n';

/** `iconOnly` leaves just the letter, for the collapsed sidebar. */
defineProps<{ compact?: boolean; iconOnly?: boolean }>();
</script>

<template>
  <div class="flex items-center" :class="compact ? 'gap-2.5' : 'gap-3.5'">
    <div
      class="grid shrink-0 place-items-center bg-white font-[850] text-brand"
      :class="compact ? 'size-[42px] rounded-xl text-2xl desktop:size-12 desktop:text-3xl' : 'size-[58px] rounded-panel text-4xl'"
      aria-hidden="true"
    >
      E
    </div>
    <div v-if="!iconOnly">
      <strong class="block tracking-[0.1px] text-white" :class="compact ? 'text-xl tablet:text-2xl' : 'text-3xl'">EduPractic</strong>
      <small class="text-white" :class="compact ? 'hidden text-sm min-[420px]:block desktop:text-base' : 'text-md'">{{ t('Quản lý kiến tập sư phạm') }}</small>
    </div>
  </div>
</template>
