<script setup lang="ts">
import { LoaderCircle } from '@lucide/vue';
import { errorMessage } from '@/api/error';
import { t } from '@/lib/i18n';

/** Shown in place of content that has not arrived. */
defineProps<{ error?: unknown }>();
</script>

<template>
  <div class="flex items-center justify-center gap-2 px-4 py-10 text-center text-base leading-normal text-muted">
    <p v-if="error" role="alert" class="text-danger-ink">{{ errorMessage(error) }}</p>
    <template v-else><LoaderCircle :size="18" class="animate-spin" aria-hidden="true" /><span>{{ t('Đang tải…') }}</span></template>
  </div>
</template>
