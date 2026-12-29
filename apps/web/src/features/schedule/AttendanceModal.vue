<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { api } from '@/api/client';
import type { ActivityRow, AttendanceRow, AttendanceStatus, Items } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import ExportButton from '@/components/ExportButton.vue';
import BaseModal from '@/components/BaseModal.vue';
import EmptyState from '@/components/EmptyState.vue';
import FormError from '@/components/FormError.vue';
import LoadState from '@/components/LoadState.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { formatTime, formatTimeRange } from '@/lib/format';
import { t } from '@/lib/i18n';
import { optionsOf } from '@/lib/labels';

const props = defineProps<{ activity: ActivityRow; readOnly: boolean }>();
const emit = defineEmits<{ close: [] }>();

const { data, error } = useApiQuery<Items<AttendanceRow>>(`/activities/${props.activity.id}/attendances`);
// What is marked here, beside the saved row it started from. A refetch brings the latest marks but leaves the changed rows alone. Nobody is preset as present.
interface Mark { status: AttendanceStatus | ''; note: string; saved: AttendanceRow; isOutdated: boolean }
const marks = ref<Record<string, Mark>>();
const isChanged = ({ status, note, saved }: Mark) => status !== (saved.status ?? '') || (!!status && note !== (saved.note ?? ''));
watch(data, (value) => {
  if (!value) return;
  const next: Record<string, Mark> = {};
  for (const row of value.data) {
    const mark = marks.value?.[row.enrollmentId];
    next[row.enrollmentId] = mark && isChanged(mark)
      ? { ...mark, saved: row, isOutdated: mark.isOutdated || mark.saved.recordedAt !== row.recordedAt }
      : { status: row.status ?? '', note: row.note ?? (row.status ? '' : mark?.note ?? ''), saved: row, isOutdated: false };
  }
  marks.value = next;
}, { immediate: true });
const changed = computed(() => Object.values(marks.value ?? {}).filter(isChanged));

function markAll() {
  for (const mark of Object.values(marks.value!)) mark.status ||= 'PRESENT';
}
const checkedIn = computed(() => (data.value?.data ?? []).filter((row) => row.checkedInAt));
function markCheckedIn() {
  for (const row of checkedIn.value) marks.value![row.enrollmentId]!.status ||= 'PRESENT';
}
const save = useAction(
  () => {
    // Only the rows changed here, so a mark made by the other supervisor meanwhile stays.
    const items = changed.value.map(({ status, note, saved }) => ({ enrollmentId: saved.enrollmentId, status, note, seenAt: saved.recordedAt }));
    return api.put(`/activities/${props.activity.id}/attendances`, { items });
  },
  { inline: true, success: 'Đã lưu điểm danh.', done: () => emit('close') },
);
</script>

<template>
  <BaseModal :title="t('Điểm danh {group}', { group: activity.groupName })" wide :keep-open="!readOnly" @close="emit('close')">
    <p class="mb-4 text-sm leading-relaxed text-muted"><b class="text-ink">{{ activity.title }}</b><br />{{ formatTimeRange(activity.startAt, activity.endAt) }}</p>
    <LoadState v-if="!data || !marks" :error="error" />
    <EmptyState v-else-if="data.data.length === 0">{{ t('Nhóm chưa có sinh viên nào.') }}</EmptyState>
    <template v-else>
      <div class="mb-2 flex flex-wrap items-center gap-2">
        <ExportButton :path="`/activities/${activity.id}/attendances/export`" />
        <BaseButton icon="confirm" v-if="!readOnly && checkedIn.length" size="sm" variant="light" @click="markCheckedIn">{{ t('Đánh dấu có mặt cho {count} người đã tự báo', { count: checkedIn.length }) }}</BaseButton>
        <BaseButton icon="confirm" v-if="!readOnly" size="sm" variant="light" @click="markAll">{{ t('Đánh dấu có mặt cho người chưa chọn') }}</BaseButton>
      </div>
      <ul>
        <li v-for="row in data.data" :key="row.enrollmentId" class="flex flex-wrap items-center gap-2.5 border-t border-row py-2.5">
          <div class="min-w-[180px] flex-1"><b class="block text-base">{{ row.fullName }}</b><span class="text-xs text-muted">{{ row.studentCode }}<template v-if="row.checkedInAt"> · {{ t('Đã báo có mặt lúc {time}', { time: formatTime(row.checkedInAt) }) }}</template></span></div>
          <template v-if="readOnly">
            <span class="text-sm text-muted">{{ row.note }}</span>
            <StatusPill v-if="row.status" kind="attendance" :value="row.status" /><span v-else class="text-sm text-muted">{{ t('Chưa điểm danh') }}</span>
          </template>
          <template v-else>
            <select v-model="marks[row.enrollmentId]!.status" class="input w-auto!" :aria-label="t('Điểm danh {name}', { name: row.fullName })">
              <!-- A saved mark can be corrected but not taken back. -->
              <option v-if="!row.status" value="">{{ t('Chưa điểm danh') }}</option>
              <option v-for="option in optionsOf('attendance')" :key="option.value" :value="option.value">{{ option.label }}</option>
            </select>
            <input v-model="marks[row.enrollmentId]!.note" class="input tablet:w-48!" maxlength="200" :disabled="!marks[row.enrollmentId]!.status" :placeholder="t('Ghi chú')" :aria-label="t('Ghi chú cho {name}', { name: row.fullName })" />
            <p v-if="marks[row.enrollmentId]!.isOutdated && row.status" class="w-full text-sm font-semibold text-accent-ink">
              {{ t('Người khác vừa ghi: {status}. Lưu lại sẽ thay bằng lựa chọn của bạn.', { status: optionsOf('attendance').find((option) => option.value === row.status)!.label }) }}
            </p>
          </template>
        </li>
      </ul>
    </template>
    <FormError :message="save.error" />
    <template #actions>
      <BaseButton icon="close" variant="gray" @click="emit('close')">{{ t('Đóng') }}</BaseButton>
      <BaseButton icon="save" v-if="!readOnly" :pending="save.pending" :disabled="!changed.length" @click="save.execute()">{{ t('Lưu điểm danh') }}</BaseButton>
    </template>
  </BaseModal>
</template>
