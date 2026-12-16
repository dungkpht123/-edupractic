<script setup lang="ts">
import { CircleCheck, TriangleAlert, X } from '@lucide/vue';
import { nextTick, useTemplateRef, watch } from 'vue';
import { currentToast, dismissToast } from '@/composables/toast';
import { t } from '@/lib/i18n';

// A popover sits in the top layer, so the message stays visible above an open dialog.
const host = useTemplateRef('host');
watch(currentToast, async (toast) => {
  await nextTick();
  host.value!.hidePopover();
  if (toast) host.value!.showPopover();
});
</script>

<template>
  <div
    ref="host"
    popover="manual"
    role="status"
    class="inset-auto right-5 bottom-5 m-0 max-w-[min(420px,calc(100vw-40px))] items-start gap-2.5 rounded-[11px] px-4 py-[13px] text-sm leading-normal text-white shadow-float open:flex"
    :class="currentToast?.tone === 'error' ? 'bg-danger' : 'bg-toast'"
  >
    <component :is="currentToast?.tone === 'error' ? TriangleAlert : CircleCheck" :size="16" class="mt-px shrink-0" aria-hidden="true" />
    <span>{{ currentToast?.message }}</span>
    <button type="button" class="ml-1 shrink-0 rounded opacity-80 hover:opacity-100" :aria-label="t('Đóng thông báo')" @click="dismissToast"><X :size="16" /></button>
  </div>
</template>
