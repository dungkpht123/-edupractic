<script setup lang="ts">
import { RotateCcw } from '@lucide/vue';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import type { Query } from '@/api/client';
import type { Selection } from '@/composables/useSelection';
import { t, type Label } from '@/lib/i18n';
import SearchInput from './SearchInput.vue';
import ExportButton from './ExportButton.vue';

/** One row for every list: search, filters, then export and the main action on the right. The chosen rows are counted below it. */
const props = withDefaults(
  defineProps<{ search: string; placeholder?: Label; filtering?: boolean; exportPath?: string; exportQuery?: Query; selection?: Selection; total?: number }>(),
  { placeholder: 'Tìm kiếm trong danh sách...' },
);
const emit = defineEmits<{ search: [value: string]; clear: [] }>();

const typed = ref(props.search);
watch(() => props.search, (value) => {
  clearTimeout(timer);
  typed.value = value;
});
let timer: ReturnType<typeof setTimeout>;
function commit() {
  clearTimeout(timer);
  emit('search', typed.value.trim());
}
function onInput() {
  clearTimeout(timer);
  timer = setTimeout(commit, 250);
}

const chosen = computed(() => props.selection?.count(props.total ?? 0) ?? 0);
const allChosen = computed(() => chosen.value > 0 && chosen.value === props.total);
onBeforeUnmount(() => clearTimeout(timer));
function reset() {
  clearTimeout(timer);
  typed.value = '';
  emit('clear');
}
</script>

<template>
  <div class="list-controls mb-3.5">
    <div class="toolbar flex flex-wrap items-center gap-2.5">
      <SearchInput v-model="typed" class="list-search" :placeholder="placeholder" @update:model-value="onInput" @commit="commit" />
      <slot />
      <button
        v-if="filtering || search" type="button" class="grid size-10 shrink-0 place-items-center rounded-control text-brand-ink hover:bg-brand-soft"
        :aria-label="t('Xóa bộ lọc')" :title="t('Xóa bộ lọc')" @click="reset"
      >
        <RotateCcw :size="16" aria-hidden="true" />
      </button>
      <div v-if="exportPath || $slots.actions" class="list-actions ml-auto flex flex-wrap items-center gap-2">
        <ExportButton v-if="exportPath" :path="exportPath" :query="exportQuery" :selection="selection" :total="total" />
        <slot name="actions" />
      </div>
    </div>
    <div v-if="selection && total && chosen" class="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-control border border-hover-line bg-brand-soft px-3 py-2 text-base text-brand-ink">
      <span aria-live="polite" class="font-semibold">{{ t('Đã chọn {count}', { count: chosen }) }}</span>
      <button v-if="!allChosen" type="button" class="link" @click="selection.selectAll()">{{ t('Chọn tất cả {count} kết quả', { count: total }) }}</button>
      <button type="button" class="link ml-auto" @click="selection.clear()">{{ t('Bỏ chọn') }}</button>
    </div>
  </div>
</template>

<style scoped>
.list-controls { container-type: inline-size; }
.list-search { flex: 1 1 210px; max-width: 450px; }
.list-actions { min-width: 0; max-width: 100%; }
@container (max-width: 860px) {
  .list-search { flex-basis: 100%; max-width: none; }
}
@container (max-width: 580px) {
  .list-actions { width: 100%; justify-content: space-between; }
  .list-actions > :deep(button) { flex: 1 1 auto; }
  .toolbar { gap: 8px; }
  .list-actions :deep(.export-options) { left: 0; right: auto; }
}
@container (max-width: 350px) {
  .list-actions > :deep(button), .list-actions :deep(.export-split button) {
    padding-inline: 8px;
    font-size: 13px;
  }
}
</style>
