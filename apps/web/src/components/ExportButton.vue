<script setup lang="ts">
import { ref } from 'vue';
import { downloadFile, type Query } from '@/api/client';
import { errorMessage } from '@/api/error';
import type { Selection } from '@/composables/useSelection';
import { toast } from '@/composables/toast';
import { t } from '@/lib/i18n';

const props = defineProps<{ path: string; query?: Query; total?: number; selection?: Selection }>();
const format = ref<'xlsx' | 'pdf'>('xlsx');
const scope = ref<'all' | 'page' | 'selected'>('all');
const pending = ref(false);

async function run() {
  if (pending.value) return;
  pending.value = true;
  try {
    const chosen = props.selection ? props.selection.fileQuery(scope.value) : { scope: 'all' as const };
    await downloadFile(props.path, '', { ...props.query, ...chosen, format: format.value });
  } catch (cause) {
    toast(errorMessage(cause), 'error');
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <span class="inline-flex flex-wrap items-center gap-2">
    <template v-if="selection && total !== undefined">
      <span class="text-sm text-muted">{{ t('Đã chọn {count}', { count: selection.count(total) }) }}</span>
      <button type="button" class="link text-sm" @click="selection.selectAll()">{{ t('Chọn tất cả {count} kết quả', { count: total }) }}</button>
      <button v-if="selection.count(total)" type="button" class="link text-sm" @click="selection.clear()">{{ t('Bỏ chọn') }}</button>
      <select v-model="scope" class="input input-sm w-auto" :aria-label="t('Phạm vi xuất')">
        <option value="all">{{ t('Tất cả kết quả') }}</option>
        <option value="page">{{ t('Trang hiện tại') }}</option>
        <option value="selected" :disabled="selection.count(total) === 0">{{ t('Các dòng đã chọn') }}</option>
      </select>
    </template>
    <select v-model="format" class="input input-sm w-auto" :aria-label="t('Định dạng tệp')">
      <option value="xlsx">Excel</option>
      <option value="pdf">PDF</option>
    </select>
    <button type="button" class="link text-sm" :disabled="pending || (selection && scope === 'selected' && selection.count(total ?? 0) === 0)" @click="run">
      {{ pending ? t('Đang tạo tệp...') : t('Xuất file') }}
    </button>
  </span>
</template>
