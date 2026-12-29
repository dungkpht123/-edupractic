<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { api } from '@/api/client';
import type { EvaluationForm, SupervisorKind } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import FormField from '@/components/FormField.vue';
import LoadState from '@/components/LoadState.vue';
import NoticeBox from '@/components/NoticeBox.vue';
import SegmentedControl from '@/components/SegmentedControl.vue';
import StatusPill from '@/components/StatusPill.vue';
import { ask } from '@/composables/confirm';
import { confirmDiscard, useLeaveGuard } from '@/composables/leave';
import { useDetailTitle } from '@/composables/pageTitle';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { useRecordPlan } from '@/composables/useCurrentPlan';
import { formatDateTime, formatNumber, formatScore } from '@/lib/format';
import { t } from '@/lib/i18n';
import { supervisorLabel } from '@/lib/labels';
import { sideScore } from '@/lib/score';
import { copySheet, type Draft, isDirty, openClashes, refreshDraft, settle, type Sheet, startDraft, toSheet } from '@/lib/scoreSheet';
import { useSessionStore } from '@/stores/session';
import SheetClashes from './SheetClashes.vue';

const session = useSessionStore();
const route = useRoute();
const router = useRouter();
const id = route.params.id as string;
const kind = ref<SupervisorKind>(route.query.kind === 'MENTOR' ? 'MENTOR' : 'LECTURER');
const formQuery = computed(() => (session.role === 'SUPER_ADMIN' ? { kind: kind.value } : {}));
const { data: form, error } = useApiQuery<EvaluationForm>(`/enrollments/${id}/evaluation`, formQuery);
useDetailTitle(() => (form.value ? t('Phiếu đánh giá: {name}', { name: form.value.fullName }) : undefined));

useRecordPlan(() => form.value?.planId);

// One draft per side, so a super administrator can look at the other side without losing what was typed.
const drafts = reactive<Partial<Record<SupervisorKind, Draft>>>({});
watch(form, (value) => {
  if (!value) return;
  const latest = toSheet(value.criteria.map((c) => [c.id, c.score]), value);
  const draft = drafts[value.evaluatorKind];
  drafts[value.evaluatorKind] = draft && value.canEdit ? refreshDraft(draft, latest) : startDraft(latest);
}, { immediate: true });
// The previous side stays in `form` while the other one loads.
const draft = computed(() => (form.value && (session.role !== 'SUPER_ADMIN' || form.value.evaluatorKind === kind.value) ? drafts[form.value.evaluatorKind] : undefined));
const hasClash = computed(() => !!draft.value && openClashes(draft.value).length > 0);
const unsaved = () => Object.values(drafts).filter(isDirty);
useLeaveGuard(async () => {
  if (!unsaved().length) return true;
  if (!(await confirmDiscard(t('Phiếu có thay đổi chưa lưu. Rời trang sẽ mất phần này.')))) return false;
  for (const one of unsaved()) Object.assign(one, startDraft(one.saved));
  return true;
});

const total = computed(() => {
  const scores = form.value?.criteria.map((c) => draft.value?.typed.scores[c.id]) ?? [];
  return scores.length > 0 && scores.every((score) => typeof score === 'number')
    ? sideScore(scores as number[], form.value!.criteria.map((c) => c.maxScore))
    : null;
});
const toSend = ({ typed, saved }: Draft): Sheet => ({ ...copySheet(typed), version: saved.version });
const body = (sheet: Sheet, side: SupervisorKind) => ({ ...sheet, ...(session.role === 'SUPER_ADMIN' ? { kind: side } : {}) });
const save = useAction(async () => {
  const side = form.value!.evaluatorKind;
  const sent = toSend(draft.value!);
  const { version } = await api.put<{ version: string }>(`/enrollments/${id}/evaluation`, body(sent, side));
  Object.assign(drafts[side]!, { saved: { ...sent, version }, clashes: [] });
}, { success: 'Đã lưu phiếu nháp.' });
const submit = () => {
  // Exactly what the question shows is handed in, also when newer scores arrive while it is open.
  const side = form.value!.evaluatorKind;
  const sent = toSend(draft.value!);
  ask({
    title: t('Nộp phiếu đánh giá'),
    message: t('Nộp phiếu của {name} với điểm {score}? Sau khi nộp, chỉ cán bộ quản lý mới mở lại được.', { name: form.value!.fullName, score: formatScore(total.value) }),
    confirmLabel: t('Nộp phiếu'),
    success: 'Đã nộp phiếu đánh giá.',
    run: async () => {
      await api.post(`/enrollments/${id}/evaluation/submit`, body(sent, side));
      drafts[side] = startDraft(sent);
      // The other side still holds something unsaved, so this screen stays.
      if (!unsaved().length) await router.push({ name: 'evaluation' });
    },
  });
};
</script>

<template>
  <LoadState v-if="!form || !draft" :error="error" />
  <template v-else>
  <SegmentedControl v-if="session.role === 'SUPER_ADMIN'" v-model="kind" class="mb-3" :options="[{ value: 'LECTURER', label: supervisorLabel('LECTURER') }, { value: 'MENTOR', label: supervisorLabel('MENTOR') }]" />
  <BasePanel :title="`${form.studentCode} – ${form.fullName}`" :description="form.groupName ?? undefined">
    <template #actions>
      <StatusPill kind="evaluation" :value="form.status" />
      <RouterLink :to="{ name: 'students-detail', params: { id } }" class="link text-sm">{{ t('Xem hồ sơ kiến tập') }}</RouterLink>
    </template>
    <NoticeBox v-if="form.missingEvidence.length">{{ t('Minh chứng bắt buộc chưa được xác nhận: {list}.', { list: form.missingEvidence.join(', ') }) }}</NoticeBox>
    <p v-if="form.criteria.length === 0" class="py-8 text-center text-base text-muted">{{ t('Kế hoạch này không dùng điểm của phía bạn.') }}</p>
    <form v-else @submit.prevent="hasClash || submit()">
      <div class="overflow-x-auto">
        <table class="table-lines">
          <thead>
            <tr class="text-left">
              <th scope="col" class="px-[11px] py-3">{{ t('Tiêu chí') }}</th>
              <th scope="col" class="px-[11px] py-3 text-center whitespace-nowrap">{{ t('Tối đa') }}</th>
              <th scope="col" class="w-36 px-[11px] py-3 text-center">{{ t('Điểm') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="criterion in form.criteria" :key="criterion.id" class="border-b border-row">
              <td class="px-[11px] py-3 text-base leading-normal">{{ criterion.name }}</td>
              <td class="px-[11px] py-3 text-center text-base tabular-nums">{{ formatNumber(criterion.maxScore) }}</td>
              <td class="px-[11px] py-3 text-center">
                <input
                  v-model.number="draft.typed.scores[criterion.id]"
                  class="input text-center tabular-nums"
                  type="number"
                  min="0"
                  :max="criterion.maxScore"
                  step="0.01"
                  required
                  :disabled="!form.canEdit"
                  :aria-label="t('Điểm {criterion}', { criterion: criterion.name })"
                />
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colspan="2" class="px-[11px] py-4 text-left text-base">{{ t('Điểm của phía bạn (quy về thang 10)') }}</th>
              <td class="px-[11px] py-4 text-center text-2xl font-bold tabular-nums">{{ formatScore(form.totalScore ?? total) }}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <FormField label="Nhận xét chung" optional class="mt-3"><textarea v-model="draft.typed.comment" class="input" maxlength="2000" :disabled="!form.canEdit" /></FormField>
      <SheetClashes v-if="form.canEdit" class="mt-3" :draft="draft" :criteria="form.criteria" @settle="(field, takeTheirs) => settle(draft!, field, takeTheirs)" />
      <div v-if="form.canEdit" class="mt-4 flex flex-wrap justify-end gap-2">
        <BaseButton icon="save" variant="light" :disabled="hasClash" :pending="save.pending" @click="save.execute()">{{ t('Lưu nháp') }}</BaseButton>
        <BaseButton icon="send" type="submit" :disabled="hasClash">{{ t('Nộp phiếu') }}</BaseButton>
      </div>
      <p v-else-if="form.submittedAt" class="mt-3 text-sm text-muted">
        {{ t('Đã nộp lúc {time}. Cần sửa, hãy đề nghị cán bộ quản lý mở lại phiếu.', { time: formatDateTime(form.submittedAt) }) }}
      </p>
    </form>
  </BasePanel>
  <BasePanel v-if="form.mentor" :title="t('Đánh giá của giáo viên cơ sở')">
    <template #actions><StatusPill kind="evaluation" :value="form.mentor.status" /></template>
    <p v-if="form.mentor.score !== null" class="text-2xl font-bold tabular-nums">{{ formatScore(form.mentor.score) }}</p>
    <p v-else class="text-base text-muted">{{ form.mentor.status === 'SUBMITTED' ? t('Điểm của giáo viên cơ sở hiện ra sau khi bạn nộp phiếu của mình.') : t('Giáo viên cơ sở chưa nộp phiếu.') }}</p>
    <p v-if="form.mentor.comment" class="mt-1.5 text-base leading-relaxed whitespace-pre-line">{{ form.mentor.comment }}</p>
  </BasePanel>
  </template>
</template>
