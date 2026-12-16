<script setup lang="ts">
import { Search, X } from '@lucide/vue';
import { useTemplateRef } from 'vue';
import { t, type Label } from '@/lib/i18n';

defineProps<{ placeholder: Label }>();
const value = defineModel<string>({ required: true });
const emit = defineEmits<{ commit: [] }>();
const field = useTemplateRef('field');
function clear() {
  value.value = '';
  emit('commit');
  field.value?.focus();
}
</script>

<template>
  <div class="input-group">
    <Search :size="17" aria-hidden="true" />
    <input ref="field" v-model="value" type="search" class="input" :placeholder="t(placeholder)" :aria-label="t(placeholder)" @keydown.enter.prevent="emit('commit')" />
    <button v-if="value" type="button" class="absolute inset-y-0 right-0 grid w-9 place-items-center rounded-r-control text-muted hover:text-brand-ink" :aria-label="t('Xóa tìm kiếm')" @click="clear">
      <X :size="16" aria-hidden="true" />
    </button>
  </div>
</template>
