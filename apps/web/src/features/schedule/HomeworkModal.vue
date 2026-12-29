<script setup lang="ts">
import { ref } from 'vue';
import { api, downloadFile } from '@/api/client';
import type { ActivityRow, HomeworkRow, Items } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BaseModal from '@/components/BaseModal.vue';
import EmptyState from '@/components/EmptyState.vue';
import FormError from '@/components/FormError.vue';
import LoadState from '@/components/LoadState.vue';
import RowActions from '@/components/RowActions.vue';
import StatusPill from '@/components/StatusPill.vue';
import { ask } from '@/composables/confirm';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { formatDateTime, formatTimeRange } from '@/lib/format';
import { t } from '@/lib/i18n';
import { supervisorLabel } from '@/lib/labels';
import HomeworkForm from './HomeworkForm.vue';
import HomeworkHandIn from './HomeworkHandIn.vue';
import HomeworkSubmissions from './HomeworkSubmissions.vue';

/** The homework of one session: to give and review, or to hand in. */
const props = defineProps<{ activity: ActivityRow; canGive: boolean }>();
const emit = defineEmits<{ close: [] }>();

const { data, error } = useApiQuery<Items<HomeworkRow>>(() => `/activities/${props.activity.id}/homework`);
/** undefined: closed. null: new homework. */
const editing = ref<HomeworkRow | null>();
const opened = ref('');
const template = useAction((row: HomeworkRow) => downloadFile(`/homework/${row.id}/file`, row.file!.originalName), { inline: true });
const isOverdue = (row: HomeworkRow) => row.dueAt < new Date().toISOString();
const remove = (row: HomeworkRow) =>
  ask({
    title: t('Xóa bài tập'), message: t('Xóa bài tập "{title}"?', { title: row.title }), confirmLabel: t('Xóa bài tập'), danger: true, success: 'Đã xóa bài tập.',
    run: () => api.delete(`/homework/${row.id}`),
  });
</script>

<template>
  <BaseModal :title="t('Bài tập sau buổi')" wide keep-open @close="emit('close')">
    <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
      <p class="text-sm leading-relaxed text-muted"><b class="text-ink">{{ activity.title }}</b><br />{{ activity.groupName }} · {{ formatTimeRange(activity.startAt, activity.endAt) }}</p>
      <BaseButton v-if="canGive" icon="add" @click="editing = null">{{ t('Giao bài') }}</BaseButton>
    </div>
    <LoadState v-if="!data" :error="error" />
    <EmptyState v-else-if="data.data.length === 0">{{ t('Buổi này chưa có bài tập nào.') }}</EmptyState>
    <ul v-else class="grid gap-3.5">
      <li v-for="row in data.data" :key="row.id" class="rounded-xl border border-line p-4">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0 flex-1 basis-60">
            <h3 class="text-base font-bold break-words">{{ row.title }}</h3>
            <p class="mt-0.5 text-sm leading-relaxed text-muted">
              <span :class="{ 'font-bold text-accent-ink': isOverdue(row) && row.mine && row.mine.status !== 'CONFIRMED' && row.mine.status !== 'SUBMITTED' }">{{ t('Hạn nộp {date}', { date: formatDateTime(row.dueAt) }) }}</span>
              · {{ row.author }} ({{ supervisorLabel(row.givenBy) }})
            </p>
          </div>
          <StatusPill v-if="row.mine" kind="homework" :value="row.mine.status" />
          <RowActions
            v-else
            :actions="[
              { label: t('Bài nộp {done}/{total}', { done: row.handedIn, total: row.students }), icon: opened === row.id ? 'collapse' : 'view', run: () => (opened = opened === row.id ? '' : row.id), isExpanded: opened === row.id, isNext: row.canManage && row.waiting > 0 },
              row.canManage && { label: t('Sửa'), icon: 'edit', run: () => (editing = row) },
              row.canManage && !row.hasSubmissions && { label: t('Xóa'), icon: 'delete', run: () => remove(row), isDanger: true },
            ]"
          />
        </div>
        <p v-if="row.instructions" class="mt-2 text-base leading-relaxed whitespace-pre-line">{{ row.instructions }}</p>
        <p v-if="row.linkUrl || row.file" class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <a v-if="row.linkUrl" class="link break-all" :href="row.linkUrl" target="_blank" rel="noopener noreferrer">{{ t('Mở link tài liệu') }}</a>
          <button v-if="row.file" type="button" class="link text-left break-all" :disabled="template.pending" @click="template.execute(row)">{{ t('Tải mẫu: {title}', { title: row.file.originalName }) }}</button>
        </p>
        <HomeworkHandIn v-if="row.mine" :homework="row" />
        <HomeworkSubmissions v-else-if="opened === row.id" :homework-id="row.id" />
      </li>
    </ul>
    <FormError :message="template.error" />
    <template #actions><BaseButton icon="close" variant="gray" @click="emit('close')">{{ t('Đóng') }}</BaseButton></template>
  </BaseModal>
  <HomeworkForm v-if="editing !== undefined" :activity="activity" :homework="editing" @close="editing = undefined" />
</template>
