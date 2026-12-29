<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { api, EVERYTHING } from '@/api/client';
import type { ActivityRow, HomeworkRow, Paged } from '@/api/types';
import FormField from '@/components/FormField.vue';
import FormModal from '@/components/FormModal.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { dayOf, fromDateTimeInput, toDateTimeInput } from '@/lib/format';
import { t } from '@/lib/i18n';

const props = defineProps<{ activity: ActivityRow; homework: HomeworkRow | null }>();
const emit = defineEmits<{ close: [] }>();

const today = dayOf(new Date());
const sessionDay = dayOf(props.activity.startAt);
/** Days are counted from the session, or from today when the session is already over. */
const base = sessionDay > today ? sessionDay : today;
function endOfDay(day: string, later: number) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + later);
  return `${date.toISOString().slice(0, 10)}T23:59`;
}
const { data: schedule } = useApiQuery<Paged<ActivityRow>>(`/plans/${props.activity.planId}/activities`, { groupId: props.activity.groupId, page: 1, pageSize: EVERYTHING });
const nextSession = computed(() => {
  const after = [props.activity.startAt, new Date().toISOString()].sort().at(-1)!;
  return (schedule.value?.data ?? []).filter((row) => row.status === 'PLANNED' && row.startAt > after).map((row) => row.startAt).sort()[0];
});
const choices = computed(() => [
  ...(base === today ? [{ label: t('Cuối ngày hôm nay'), value: endOfDay(today, 0) }] : []),
  { label: t('Sau 1 ngày'), value: endOfDay(base, 1) }, { label: t('Sau 3 ngày'), value: endOfDay(base, 3) },
  ...(nextSession.value ? [{ label: t('Trước buổi kế tiếp'), value: toDateTimeInput(nextSession.value) }] : []),
]);

const form = reactive({
  title: props.homework?.title ?? '', instructions: props.homework?.instructions ?? '', linkUrl: props.homework?.linkUrl ?? '',
  dueAt: props.homework ? toDateTimeInput(props.homework.dueAt) : endOfDay(base, 1),
});
const file = ref<File>();
const save = useAction(
  () => {
    const body = new FormData();
    for (const [key, value] of Object.entries({ ...form, dueAt: fromDateTimeInput(form.dueAt) })) body.append(key, value);
    if (file.value) body.append('file', file.value);
    return props.homework ? api.patch(`/homework/${props.homework.id}`, body) : api.post(`/activities/${props.activity.id}/homework`, body);
  },
  { inline: true, success: 'Đã lưu bài tập.', done: () => emit('close') },
);
</script>

<template>
  <FormModal :title="homework ? t('Sửa bài tập') : t('Giao bài tập')" :submit-label="homework ? 'Lưu' : 'Giao bài'" :pending="save.pending" :error="save.error" @submit="save.execute()" @close="emit('close')">
    <FormField label="Tên bài tập" full><input v-model="form.title" class="input" required maxlength="200" /></FormField>
    <FormField label="Yêu cầu" optional full><textarea v-model="form.instructions" class="input" maxlength="5000" /></FormField>
    <div class="tablet:col-span-2">
      <FormField label="Hạn nộp"><input v-model="form.dueAt" class="input" type="datetime-local" required /></FormField>
      <div class="mt-2 flex flex-wrap gap-2">
        <button
          v-for="choice in choices" :key="choice.label" type="button" :aria-pressed="form.dueAt === choice.value"
          class="min-h-8 rounded-full border px-3 text-sm font-semibold transition-colors pointer-coarse:min-h-10"
          :class="form.dueAt === choice.value ? 'border-brand bg-brand-soft text-brand-ink' : 'border-line text-muted hover:border-field-hover hover:text-ink'"
          @click="form.dueAt = choice.value"
        >{{ choice.label }}</button>
      </div>
    </div>
    <FormField label="Link tài liệu" optional full><input v-model="form.linkUrl" type="url" class="input" maxlength="1000" placeholder="https://drive.google.com/..." /></FormField>
    <FormField label="Tệp mẫu" :hint="homework?.file ? 'Chọn tệp mới để thay tệp hiện có.' : 'PDF, DOCX, JPG hoặc PNG, tối đa 10 MB.'" optional full>
      <input
        type="file"
        accept=".pdf,.docx,.jpg,.jpeg,.png"
        class="input file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-brand-soft file:px-3 file:py-1.5 file:text-sm file:font-bold file:text-brand-ink"
        @change="file = ($event.target as HTMLInputElement).files?.[0]"
      />
    </FormField>
  </FormModal>
</template>
