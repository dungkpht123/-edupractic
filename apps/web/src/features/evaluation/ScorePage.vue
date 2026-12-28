<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { api } from '@/api/client';
import type { EvaluationForm, SupervisorKind } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import FormField from '@/components/FormField.vue';
import LoadState from '@/components/LoadState.vue';
import NoticeBox from '@/components/NoticeBox.vue';
import StatusPill from '@/components/StatusPill.vue';
import { ask } from '@/composables/confirm';
import { useDetailTitle } from '@/composables/pageTitle';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { formatDateTime, formatNumber, formatScore } from '@/lib/format';
import { t } from '@/lib/i18n';
import { supervisorLabel } from '@/lib/labels';
import { sideScore } from '@/lib/score';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const route = useRoute();
const router = useRouter();
const id = route.params.id as string;
const kind = ref<SupervisorKind>(route.query.kind === 'MENTOR' ? 'MENTOR' : 'LECTURER');
const formQuery = computed(() => (session.role === 'SUPER_ADMIN' ? { kind: kind.value } : {}));
const { data: form, error } = useApiQuery<EvaluationForm>(`/enrollments/${id}/evaluation`, formQuery);
useDetailTitle(() => (form.value ? t('Phiếu đánh giá: {name}', { name: form.value.fullName }) : undefined));

// Filled once. A background refetch must not overwrite scores that are being typed.
const draft = ref<{ scores: Record<string, number | ''>; comment: string }>();
watch(form, (value) => {
  if (!value || draft.value) return;
  draft.value = { scores: Object.fromEntries(value.criteria.map((c) => [c.id, c.score ?? ''])), comment: value.comment ?? '' };
}, { immediate: true });
watch(kind, () => { draft.value = undefined; });

const total = computed(() => {
  const scores = form.value?.criteria.map((c) => draft.value?.scores[c.id]) ?? [];
  return scores.length > 0 && scores.every((score) => typeof score === 'number')
    ? sideScore(scores as number[], form.value!.criteria.map((c) => c.maxScore))
    : null;
});
const scores = () => (session.role === 'SUPER_ADMIN' ? { ...draft.value, kind: kind.value } : draft.value);
const save = useAction(() => api.put(`/enrollments/${id}/evaluation`, scores()), { success: 'Đã lưu phiếu nháp.' });
const submit = () =>
  ask({
    title: t('Nộp phiếu đánh giá'),
    message: t('Nộp phiếu của {name} với điểm {score}? Sau khi nộp, chỉ cán bộ quản lý mới mở lại được.', { name: form.value!.fullName, score: formatScore(total.value) }),
    confirmLabel: t('Nộp phiếu'),
    success: 'Đã nộp phiếu đánh giá.',
    run: async () => {
      await api.post(`/enrollments/${id}/evaluation/submit`, scores());
      await router.push({ name: 'evaluation' });
    },
  });
</script>

<template>
  <LoadState v-if="!form || !draft" :error="error" />
  <template v-else>
  <div v-if="session.role === 'SUPER_ADMIN'" class="mb-3 flex flex-wrap gap-2">
    <BaseButton size="sm" :variant="kind === 'LECTURER' ? 'primary' : 'light'" @click="kind = 'LECTURER'">{{ supervisorLabel('LECTURER') }}</BaseButton>
    <BaseButton size="sm" :variant="kind === 'MENTOR' ? 'primary' : 'light'" @click="kind = 'MENTOR'">{{ supervisorLabel('MENTOR') }}</BaseButton>
  </div>
  <BasePanel :title="`${form.studentCode} – ${form.fullName}`" :description="form.groupName ?? undefined">
    <template #actions>
      <StatusPill kind="evaluation" :value="form.status" />
      <RouterLink :to="{ name: 'students-detail', params: { id } }" class="link text-sm">{{ t('Xem hồ sơ kiến tập') }}</RouterLink>
    </template>
    <NoticeBox v-if="form.missingEvidence.length">{{ t('Minh chứng bắt buộc chưa được xác nhận: {list}.', { list: form.missingEvidence.join(', ') }) }}</NoticeBox>
    <p v-if="form.criteria.length === 0" class="py-8 text-center text-base text-muted">{{ t('Kế hoạch này không dùng điểm của phía bạn.') }}</p>
    <form v-else @submit.prevent="submit">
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
                  v-model.number="draft.scores[criterion.id]"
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
      <FormField label="Nhận xét chung" optional class="mt-3"><textarea v-model="draft.comment" class="input" maxlength="2000" :disabled="!form.canEdit" /></FormField>
      <div v-if="form.canEdit" class="mt-4 flex flex-wrap justify-end gap-2">
        <BaseButton icon="save" variant="light" :pending="save.pending" @click="save.execute()">{{ t('Lưu nháp') }}</BaseButton>
        <BaseButton icon="send" type="submit">{{ t('Nộp phiếu') }}</BaseButton>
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
