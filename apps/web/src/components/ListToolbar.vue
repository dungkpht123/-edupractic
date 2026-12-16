<script setup lang="ts">
import { ref, watch } from 'vue';
import { t, type Label } from '@/lib/i18n';

const props = withDefaults(defineProps<{ search: string; placeholder?: Label; filtering?: boolean }>(), { placeholder: 'Tìm kiếm trong danh sách...' });
const emit = defineEmits<{ search: [value: string]; clear: [] }>();

const typed = ref(props.search);
watch(() => props.search, (value) => (typed.value = value));
let timer: ReturnType<typeof setTimeout>;
function commit() {
  clearTimeout(timer);
  emit('search', typed.value.trim());
}
function onInput() {
  clearTimeout(timer);
  timer = setTimeout(commit, 250);
}
</script>

<template>
  <div class="toolbar mb-4 flex flex-wrap items-center gap-2.5 [&_select]:w-auto [&_select]:max-w-full">
    <input v-model="typed" type="search" class="input min-w-[220px] flex-1 tablet:max-w-[360px]" :placeholder="t(placeholder)" :aria-label="t(placeholder)" @input="onInput" @keydown.enter.prevent="commit" />
    <slot />
    <button v-if="search || filtering" type="button" class="inline-flex min-h-10 items-center rounded-xl px-3 text-md font-semibold text-brand-ink hover:bg-brand-soft" @click="emit('clear')">{{ t('Xóa bộ lọc') }}</button>
  </div>
</template>
