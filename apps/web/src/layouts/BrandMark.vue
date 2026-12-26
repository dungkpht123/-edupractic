<script setup lang="ts">
import { t } from '@/lib/i18n';

/** `iconOnly` leaves just the mark, for the collapsed sidebar. */
defineProps<{ compact?: boolean; iconOnly?: boolean }>();
</script>

<template>
  <div class="flex items-center" :class="compact ? 'gap-2.5' : 'gap-3.5'">
    <img
      src="/favicon.svg"
      alt=""
      class="shrink-0 rounded-xl ring-2 ring-white/85"
      :class="compact ? 'size-[42px] desktop:size-12' : 'size-[58px] rounded-panel'"
      aria-hidden="true"
    />
    <div v-if="!iconOnly">
      <strong class="block tracking-[0.1px] text-white" :class="compact ? 'text-xl tablet:text-2xl' : 'text-3xl'">EduPractic</strong>
      <small class="text-white" :class="compact ? 'hidden text-sm min-[420px]:block desktop:text-base' : 'text-md'">{{ t('Quản lý kiến tập sư phạm') }}</small>
    </div>
  </div>
</template>
