<script setup lang="ts">
import { api } from '@/api/client';
import type { ClosureRow, Items } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BaseModal from '@/components/BaseModal.vue';
import EmptyState from '@/components/EmptyState.vue';
import LoadState from '@/components/LoadState.vue';
import { ask } from '@/composables/confirm';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { formatDateTime } from '@/lib/format';
import { t } from '@/lib/i18n';

/** Each item of the plan for each group of the lecturer: still taking files, or closed. */
const props = defineProps<{ planId: string }>();
const emit = defineEmits<{ close: [] }>();
const { data, error } = useApiQuery<Items<ClosureRow>>(() => `/plans/${props.planId}/submission-closures`);
const url = (row: ClosureRow) => `/groups/${row.groupId}/requirements/${row.requirementId}`;
const reopen = useAction((row: ClosureRow) => api.post(`${url(row)}/reopen`), { success: 'Đã mở lại nhận bài.' });
const closeItem = (row: ClosureRow) =>
  ask({
    title: t('Đóng nhận bài'),
    message: t('{group} sẽ không nộp được {title} nữa cho đến khi bạn mở lại. Sinh viên chưa nộp sẽ nhận thông báo.', { group: row.groupName, title: row.requirementTitle }),
    confirmLabel: t('Đóng nhận bài'), danger: true, success: 'Đã đóng nhận bài.', run: () => api.post(`${url(row)}/close`),
  });
</script>

<template>
  <BaseModal :title="t('Đóng, mở nhận bài')" wide @close="emit('close')">
    <p class="mb-3 text-base leading-relaxed text-muted">{{ t('Sau hạn, sinh viên vẫn nộp được và bạn nhận thông báo nộp trễ. Đóng hạng mục khi bạn không muốn nhận thêm bài.') }}</p>
    <LoadState v-if="!data" :error="error" />
    <EmptyState v-else-if="data.data.length === 0">{{ t('Bạn chưa phụ trách nhóm nào hoặc đợt này không yêu cầu nộp hồ sơ.') }}</EmptyState>
    <ul v-else>
      <li v-for="row in data.data" :key="`${row.groupId}:${row.requirementId}`" class="flex flex-wrap items-center gap-x-4 gap-y-2.5 border-t border-row py-3">
        <div class="min-w-[220px] flex-1">
          <b class="block text-base leading-normal">{{ row.requirementTitle }}</b>
          <span class="block text-sm leading-normal text-muted">{{ row.groupName }} · {{ t('Hạn nộp {date}', { date: formatDateTime(row.dueAt) }) }} · {{ t('{done}/{total} đã nộp', { done: row.handedIn, total: row.students }) }}</span>
          <span v-if="row.closedAt" class="block text-sm leading-normal font-semibold text-accent-ink">{{ t('Đã đóng lúc {time}', { time: formatDateTime(row.closedAt) }) }}</span>
        </div>
        <BaseButton icon="reset" v-if="row.closedAt" size="sm" variant="light" :disabled="reopen.pending" :aria-label="`${t('Mở lại')}: ${row.requirementTitle}, ${row.groupName}`" @click="reopen.execute(row)">{{ t('Mở lại') }}</BaseButton>
        <BaseButton icon="lock" v-else size="sm" variant="dangerLight" :aria-label="`${t('Đóng nhận bài')}: ${row.requirementTitle}, ${row.groupName}`" @click="closeItem(row)">{{ t('Đóng nhận bài') }}</BaseButton>
      </li>
    </ul>
    <template #actions><BaseButton icon="close" variant="gray" @click="emit('close')">{{ t('Đóng') }}</BaseButton></template>
  </BaseModal>
</template>
