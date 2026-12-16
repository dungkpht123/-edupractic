<script setup lang="ts">
import { computed, ref } from 'vue';
import { t, type Label } from '@/lib/i18n';
import EmptyState from './EmptyState.vue';

/** Searchable checkbox list for choosing several people. */
const props = defineProps<{ items: { id: string; label: string; sub: string }[]; empty: Label }>();
const selected = defineModel<string[]>({ required: true });

const search = ref('');
const shown = computed(() => {
  const needle = search.value.trim().toLocaleLowerCase('vi');
  return props.items.filter((item) => `${item.label} ${item.sub}`.toLocaleLowerCase('vi').includes(needle));
});
const allShown = computed(() => shown.value.length > 0 && shown.value.every((item) => selected.value.includes(item.id)));
function toggleAll() {
  const ids = shown.value.map((item) => item.id);
  selected.value = allShown.value ? selected.value.filter((id) => !ids.includes(id)) : [...new Set([...selected.value, ...ids])];
}
</script>

<template>
  <EmptyState v-if="items.length === 0">{{ t(empty) }}</EmptyState>
  <div v-else>
    <input v-model="search" type="search" class="input" :placeholder="t('Tìm theo mã hoặc họ tên...')" :aria-label="t('Tìm trong danh sách')" />
    <div class="mt-2.5 flex items-center justify-between text-sm text-muted">
      <label class="flex cursor-pointer items-center gap-2"><input type="checkbox" class="check" :checked="allShown" @change="toggleAll" /><span>{{ t('Chọn tất cả đang hiển thị') }}</span></label>
      <span>{{ t('Đã chọn {count}', { count: selected.length }) }}</span>
    </div>
    <div class="mt-2 max-h-[320px] overflow-y-auto rounded-control border border-line">
      <label v-for="item in shown" :key="item.id" class="flex cursor-pointer items-center gap-3 border-b border-row px-3 py-2.5 last:border-0 hover:bg-canvas">
        <input v-model="selected" type="checkbox" class="check" :value="item.id" />
        <span class="min-w-0"><b class="block text-base">{{ item.label }}</b><span class="text-xs text-muted">{{ item.sub }}</span></span>
      </label>
      <EmptyState v-if="shown.length === 0">{{ t('Không tìm thấy ai phù hợp.') }}</EmptyState>
    </div>
  </div>
</template>
