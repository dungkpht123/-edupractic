<script lang="ts">
import type { Label } from '@/lib/i18n';

export interface Column { key: string; label: Label; align?: 'right' | 'center'; nowrap?: boolean; sort?: boolean }
</script>

<script setup lang="ts" generic="T extends object">
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from '@lucide/vue';
import { computed } from 'vue';
import type { Items, Paged } from '@/api/types';
import { t } from '@/lib/i18n';
import BaseButton from './BaseButton.vue';
import EmptyState from './EmptyState.vue';
import LoadState from './LoadState.vue';

const props = withDefaults(
  defineProps<{
    columns: Column[];
    data: Items<T> | Paged<T> | undefined;
    rowKey: (row: T) => string | number;
    error?: unknown;
    empty?: Label;
    minWidth?: number;
    sort?: string;
    dir?: 'asc' | 'desc';
    selectable?: boolean;
    /** The table is the page, so it brings its own panel. Without it the table sits inside another one. */
    panel?: boolean;
    isSelected?: (key: string) => boolean;
  }>(),
  { empty: 'Chưa có dữ liệu.', minWidth: 650, dir: 'asc' },
);
const emit = defineEmits<{ page: [value: number]; pageSize: [value: number]; sort: [key: string]; toggle: [key: string]; togglePage: [keys: string[], on: boolean] }>();
defineSlots<{ [cell: string]: (props: { row: T; index: number }) => unknown } & { empty?: () => unknown }>();

const meta = computed(() => (props.data && 'meta' in props.data ? props.data.meta : null));
const lastPage = computed(() => (meta.value ? Math.max(1, Math.ceil(meta.value.total / meta.value.pageSize)) : 1));
const rows = computed(() => props.data?.data ?? []);
const keys = computed(() => rows.value.map((row) => String(props.rowKey(row))));
const pageSelected = computed(() => props.selectable && keys.value.length > 0 && keys.value.every((key) => props.isSelected?.(key)));
const pagePartial = computed(() => props.selectable && keys.value.some((key) => props.isSelected?.(key)) && !pageSelected.value);
const cell = (row: T, key: string) => (row as Record<string, unknown>)[key] ?? '—';
const numberOf = (index: number) => (meta.value ? (meta.value.page - 1) * meta.value.pageSize + index + 1 : index + 1);
const alignment = (column: Column) => [
  column.align === 'right' ? 'text-right' : column.align === 'center' ? 'text-center' : 'text-left',
  { 'whitespace-nowrap': column.nowrap },
];
const sizes = [10, 20, 50, 100];
</script>

<template>
  <section :class="{ 'mb-[17px] overflow-hidden rounded-panel border border-line bg-surface shadow-panel [&_td:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4': panel }">
    <LoadState v-if="!data" :error="error" />
    <template v-else>
      <!-- "relative" keeps the hidden header texts inside, or they would widen the whole page on a phone. -->
      <div v-if="data.data.length" class="relative overflow-x-auto">
        <table class="w-full border-collapse" :style="{ minWidth: `${minWidth}px` }">
          <thead>
            <tr>
              <th v-if="selectable" scope="col" class="bg-head w-10 px-2 py-[13px]">
                <input type="checkbox" class="check" :checked="pageSelected" :indeterminate="pagePartial" :aria-label="t('Chọn trang này')" @change="emit('togglePage', keys, !pageSelected)" />
              </th>
              <th scope="col" class="bg-head px-[11px] py-[13px] text-left text-xs font-[750] tracking-[0.4px] text-muted uppercase">{{ t('STT') }}</th>
              <th
                v-for="column in columns"
                :key="column.key"
                :aria-sort="column.sort ? (sort !== column.key ? 'none' : dir === 'desc' ? 'descending' : 'ascending') : undefined"
                scope="col"
                class="bg-head px-[11px] py-[13px] text-xs font-[750] tracking-[0.4px] text-muted uppercase"
                :class="alignment(column)"
              >
                <button v-if="column.sort" type="button" class="inline-flex items-center gap-1 uppercase hover:text-brand-ink" :aria-label="t(column.label)" @click="emit('sort', column.key)">
                  <span :class="{ 'sr-only': column.key === 'actions' }">{{ t(column.label) }}</span>
                  <component :is="sort !== column.key ? ArrowUpDown : dir === 'desc' ? ArrowDown : ArrowUp" :size="12" :class="sort === column.key ? 'text-brand-ink' : 'text-muted/70'" aria-hidden="true" />
                </button>
                <span v-else :class="{ 'sr-only': column.key === 'actions' }">{{ t(column.label) }}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, index) in data.data" :key="rowKey(row)" class="border-b border-row last:border-0 hover:bg-hover" :class="{ 'bg-brand-soft': selectable && isSelected?.(String(rowKey(row))) }">
              <td v-if="selectable" class="px-2 py-3.5">
                <input
                  type="checkbox"
                  class="check"
                  :checked="isSelected?.(String(rowKey(row)))"
                  :aria-label="t('Chọn dòng {index}', { index: numberOf(index) })"
                  @change="emit('toggle', String(rowKey(row)))"
                />
              </td>
              <td class="px-[11px] py-3.5 text-sm text-muted tabular-nums">{{ numberOf(index) }}</td>
              <td v-for="column in columns" :key="column.key" class="px-[11px] py-3.5 text-sm leading-normal tabular-nums" :class="alignment(column)">
                <slot :name="column.key" :row="row" :index="index">{{ cell(row, column.key) }}</slot>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <EmptyState v-else><slot name="empty">{{ t(empty) }}</slot></EmptyState>
      <div v-if="meta && meta.total > 0" class="flex flex-wrap items-center justify-between gap-3 text-sm text-muted" :class="panel ? 'border-t border-row px-4 py-3' : 'mt-[11px]'">
        <span>{{ t('Hiển thị {from}–{to} trong {total} bản ghi.', { from: (meta.page - 1) * meta.pageSize + 1, to: Math.min(meta.page * meta.pageSize, meta.total), total: meta.total }) }}</span>
        <div class="flex flex-wrap items-center gap-2">
          <label class="flex items-center gap-1">
            <span class="sr-only">{{ t('Số dòng mỗi trang') }}</span>
            <select class="input input-sm w-auto" :value="meta.pageSize" :aria-label="t('Số dòng mỗi trang')" @change="emit('pageSize', Number(($event.target as HTMLSelectElement).value))">
              <option v-for="size in sizes" :key="size" :value="size">{{ size }}</option>
            </select>
          </label>
          <BaseButton variant="gray" size="sm" :disabled="meta.page <= 1" :aria-label="t('Trang đầu')" @click="emit('page', 1)"><ChevronsLeft :size="16" /></BaseButton>
          <BaseButton variant="gray" size="sm" :disabled="meta.page <= 1" :aria-label="t('Trang trước')" @click="emit('page', meta.page - 1)"><ChevronLeft :size="16" /></BaseButton>
          <span>{{ t('Trang {page}/{last}', { page: meta.page, last: lastPage }) }}</span>
          <BaseButton variant="gray" size="sm" :disabled="meta.page >= lastPage" :aria-label="t('Trang sau')" @click="emit('page', meta.page + 1)"><ChevronRight :size="16" /></BaseButton>
          <BaseButton variant="gray" size="sm" :disabled="meta.page >= lastPage" :aria-label="t('Trang cuối')" @click="emit('page', lastPage)"><ChevronsRight :size="16" /></BaseButton>
        </div>
      </div>
    </template>
  </section>
</template>
