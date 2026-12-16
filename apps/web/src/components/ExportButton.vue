<script setup lang="ts">
import { ChevronDown, FileSpreadsheet, FileText, LoaderCircle } from '@lucide/vue';
import { computed, ref } from 'vue';
import { downloadFile, type Query } from '@/api/client';
import { errorMessage } from '@/api/error';
import { useMenu } from '@/composables/useMenu';
import type { Selection } from '@/composables/useSelection';
import { toast } from '@/composables/toast';
import { t, type Label } from '@/lib/i18n';

type Format = 'xlsx' | 'pdf';
type Scope = 'all' | 'page' | 'selected';

/** The button gives an Excel file of the ticked rows, or of every row when none is ticked. The arrow offers the other files. */
const props = defineProps<{ path: string; query?: Query; total?: number; selection?: Selection }>();
const open = useMenu();
const alignLeft = ref(false);
const pending = ref(false);
const chosen = computed(() => props.selection?.count(props.total ?? 0) ?? 0);

const formats: { value: Format; label: Label; icon: typeof FileText }[] = [
  { value: 'xlsx', label: 'Tệp Excel', icon: FileSpreadsheet }, { value: 'pdf', label: 'Tệp PDF', icon: FileText },
];
const scopes = computed<{ value: Scope; label: Label }[]>(() => [
  { value: 'all', label: 'Tất cả kết quả' },
  ...(props.selection ? [{ value: 'page', label: 'Trang hiện tại' } as const, { value: 'selected', label: 'Các dòng đã chọn' } as const] : []),
]);

/** The menu (w-56) hangs from the right edge of the button, or from the left edge where the dialog or page would cut it off. */
function toggle(event: MouseEvent) {
  const arrow = event.currentTarget as HTMLElement;
  const edge = arrow.closest('dialog, main')?.getBoundingClientRect().left ?? 0;
  alignLeft.value = arrow.getBoundingClientRect().right - edge < 224;
  open.value = !open.value;
}

async function run(format: Format, scope: Scope) {
  if (pending.value) return;
  open.value = false;
  pending.value = true;
  try {
    const rows = props.selection ? props.selection.fileQuery(scope) : { scope: 'all' as const };
    await downloadFile(props.path, '', { ...props.query, ...rows, format });
  } catch (cause) {
    toast(errorMessage(cause), 'error');
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <div ref="menu" class="relative inline-flex" @keydown.esc.stop="open = false">
    <div class="export-split inline-flex min-h-10 items-stretch divide-x divide-line overflow-hidden rounded-control border border-field bg-surface text-base font-semibold text-brand-ink shadow-xs transition-colors hover:border-field-hover focus-within:ring-2 focus-within:ring-brand/30">
      <button type="button" class="inline-flex items-center gap-2 px-3 whitespace-nowrap transition-colors enabled:hover:bg-brand-soft" :disabled="pending" @click="run('xlsx', chosen ? 'selected' : 'all')">
        <LoaderCircle v-if="pending" :size="17" class="animate-spin" aria-hidden="true" /><FileSpreadsheet v-else :size="17" aria-hidden="true" />
        <span>{{ pending ? t('Đang tạo tệp...') : t('Xuất Excel') }}<template v-if="chosen && !pending"> ({{ chosen }})</template></span>
      </button>
      <button type="button" class="px-2 transition-colors enabled:hover:bg-brand-soft" :disabled="pending" :aria-label="t('Chọn cách xuất tệp')" :aria-expanded="open" @click="toggle">
        <ChevronDown :size="16" aria-hidden="true" />
      </button>
    </div>
    <div v-if="open" class="export-options absolute top-full z-30 mt-2 max-h-[55dvh] w-56 max-w-[calc(100vw-40px)] overflow-auto rounded-xl border border-line bg-surface p-1.5 shadow-menu" :class="alignLeft ? 'left-0' : 'right-0'">
      <div v-for="format in formats" :key="format.value" role="group" :aria-label="t(format.label)" class="not-first:mt-1 not-first:border-t not-first:border-line not-first:pt-1">
        <p class="flex items-center gap-2 px-3 pt-2 pb-1 text-sm font-bold text-muted"><component :is="format.icon" :size="15" aria-hidden="true" />{{ t(format.label) }}</p>
        <button
          v-for="scope in scopes"
          :key="scope.value"
          type="button"
          class="block w-full rounded-lg px-3 py-2 text-left text-base enabled:hover:bg-hover"
          :disabled="scope.value === 'selected' && !chosen"
          @click="run(format.value, scope.value)"
        >{{ t(scope.label) }}</button>
      </div>
    </div>
  </div>
</template>
