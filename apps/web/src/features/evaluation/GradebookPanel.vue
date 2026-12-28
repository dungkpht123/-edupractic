<script setup lang="ts">
import { Megaphone, PencilLine } from '@lucide/vue';
import { computed, reactive, ref, watch } from 'vue';
import { onBeforeRouteLeave, RouterLink } from 'vue-router';
import { api } from '@/api/client';
import type { EvaluationBoard, EvaluationRow, GroupRow, Items, SupervisorKind } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import EmptyState from '@/components/EmptyState.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import LetterGrade from '@/components/LetterGrade.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import LoadState from '@/components/LoadState.vue';
import NoticeBox from '@/components/NoticeBox.vue';
import PlanSummary from '@/components/PlanSummary.vue';
import StatusPill from '@/components/StatusPill.vue';
import { ask } from '@/composables/confirm';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { useListQuery } from '@/composables/useListQuery';
import { useResultActions } from '@/composables/useResultActions';
import { formatNumber, formatScore } from '@/lib/format';
import { t } from '@/lib/i18n';
import { optionsOf, supervisorLabel } from '@/lib/labels';
import { sideScore } from '@/lib/score';
import { done, missing, sumOf, total, waiting } from '@/lib/stats';
import { useSessionStore } from '@/stores/session';

/** The gradebook of one side. The lecturer also sees the school's score and the result, and decides about publishing. */
const session = useSessionStore();
const { plan, planPath, isOpen } = useCurrentPlan();
const list = useListQuery(['status', 'groupId']);
const isSuper = computed(() => session.role === 'SUPER_ADMIN');
const kind = ref<SupervisorKind>(session.role === 'MENTOR' ? 'MENTOR' : 'LECTURER');
const isLecturer = computed(() => kind.value === 'LECTURER');
const filters = computed(() => ({ search: list.search.value, ...list.filters.value, ...(isSuper.value ? { kind: kind.value } : {}) }));
// Everyone on one screen: a supervisor looks after a few groups, not a whole intake.
const { data, error } = useApiQuery<EvaluationBoard>(planPath('/evaluations'), computed(() => ({ ...filters.value, page: 1, pageSize: 5000 })));
const { data: groups } = useApiQuery<Items<GroupRow>>(planPath('/groups'));
const rows = computed(() => data.value?.data ?? []);
const criteria = computed(() => data.value?.criteria ?? []);
const { undecided, publish, hold, recall } = useResultActions(() => plan.value!.id);

const states = computed(() =>
  optionsOf('score').filter(({ value }) => (isLecturer.value ? value !== 'SUBMITTED' : ['NOT_STARTED', 'DRAFT', 'SUBMITTED'].includes(value))));
const stats = computed(() => {
  const counts = data.value?.counts;
  if (!counts) return [];
  const { NOT_STARTED = 0, DRAFT = 0, SUBMITTED = 0, WAITING = 0, READY = 0, HELD = 0, PUBLISHED = 0 } = counts;
  if (!isLecturer.value) return [total('Tổng sinh viên', sumOf(counts)), done('Đã nộp điểm', SUBMITTED), waiting('Đang chấm', DRAFT), missing('Chưa chấm', NOT_STARTED)];
  return [
    total('Tổng sinh viên', sumOf(counts)), { ...waiting('Chưa chấm xong', NOT_STARTED + DRAFT), icon: PencilLine }, waiting('Chờ cơ sở chấm', WAITING),
    { ...waiting('Chờ công bố', READY, HELD > 0 && t('{count} tạm giữ', { count: HELD })), icon: Megaphone }, done('Đã công bố', PUBLISHED),
  ];
});

// Scores being typed. A refetch fills the rows nobody has touched and leaves the others alone.
interface Draft { enrollmentId: string; fullName: string; kind: SupervisorKind; scores: Record<string, number | ''>; comment: string | null; isDirty: boolean }
const drafts = reactive<Record<string, Draft>>({});
const keyOf = (row: EvaluationRow) => `${kind.value}:${row.enrollmentId}`;
watch(data, (board) => {
  // The previous side stays on screen while the other one loads.
  if (!board || board.criteria.some((criterion) => criterion.evaluatorKind !== kind.value)) return;
  for (const row of board.data) {
    if (drafts[keyOf(row)]?.isDirty) continue;
    drafts[keyOf(row)] = {
      enrollmentId: row.enrollmentId, fullName: row.fullName, kind: kind.value, comment: row.comment, isDirty: false,
      scores: Object.fromEntries(board.criteria.map(({ id }) => [id, row.scores[id] ?? ''])),
    };
  }
}, { immediate: true });
const dirty = computed(() => Object.values(drafts).filter((draft) => draft.isDirty));
const ownScore = (row: EvaluationRow) => {
  if (!row.canEdit) return row.totalScore;
  const typed = criteria.value.map(({ id }) => drafts[keyOf(row)]?.scores[id]);
  return typed.length && typed.every((score) => typeof score === 'number') ? sideScore(typed as number[], criteria.value.map(({ maxScore }) => maxScore)) : null;
};

// The criteria of a student open under the row, so the table itself stays short.
const opened = reactive(new Set<string>());
const toggle = (row: EvaluationRow) => { if (!opened.delete(keyOf(row))) opened.add(keyOf(row)); };

const body = ({ scores, comment, kind: side }: Draft) => ({ scores, comment, ...(isSuper.value ? { kind: side } : {}) });
const save = useAction(async () => {
  for (const draft of dirty.value) {
    // Cleared first, so a score typed while this request runs is still saved next time.
    draft.isDirty = false;
    try {
      await api.put(`/enrollments/${draft.enrollmentId}/evaluation`, body(draft));
    } catch (cause) {
      draft.isDirty = true;
      throw cause;
    }
  }
}, { success: 'Đã lưu điểm nháp.' });
const submit = (row: EvaluationRow) =>
  ask({
    title: t('Nộp điểm'),
    message: t('Nộp điểm {score} của {name}? Sau khi nộp, chỉ cán bộ quản lý mới mở lại được.', { name: row.fullName, score: formatScore(ownScore(row)) }),
    confirmLabel: t('Nộp điểm'), success: 'Đã nộp điểm.',
    run: async () => {
      const draft = drafts[keyOf(row)]!;
      await api.post(`/enrollments/${row.enrollmentId}/evaluation/submit`, body(draft));
      draft.isDirty = false;
    },
  });
// Leaving saves what was typed. When that fails the page stays once, so the mistake can be read and corrected.
let hasStayed = false;
onBeforeRouteLeave(async () => {
  if (!dirty.value.length || hasStayed) return true;
  await save.execute();
  hasStayed = dirty.value.length > 0;
  return !hasStayed;
});

const canPublish = (row: EvaluationRow) => isOpen.value && (row.state === 'READY' || row.state === 'HELD') && row.overall?.evidence !== 'WAITING';
const chosen = ref<string[]>([]);
const publishable = computed(() => rows.value.filter(canPublish));
const picked = computed(() => publishable.value.filter((row) => chosen.value.includes(row.enrollmentId)));
const holdable = computed(() => picked.value.filter((row) => row.state === 'READY'));
const allPicked = computed(() => picked.value.length > 0 && picked.value.length === publishable.value.length);
const pickAll = () => { chosen.value = allPicked.value ? [] : publishable.value.map((row) => row.enrollmentId); };
const publishRows = (some: EvaluationRow[]) => publish(some, some.filter((row) => row.overall?.evidence === 'MISSING').length);
</script>

<template>
  <PlanSummary :stats="stats" />
  <p class="mb-3 px-1 text-base leading-relaxed text-muted">
    {{ isLecturer
      ? t('Bấm tên sinh viên để xem từng tiêu chí và ghi nhận xét. Điểm cơ sở hiện ra sau khi bạn nộp điểm. Sinh viên chỉ thấy kết quả khi bạn công bố.')
      : t('Bạn chấm phần điểm của cơ sở. Bấm Chấm điểm để nhập điểm, bấm tên sinh viên để xem từng tiêu chí và ghi nhận xét. Giảng viên phụ trách nhóm quyết định công bố kết quả.') }}
  </p>
  <div v-if="isSuper" class="mb-3 flex flex-wrap gap-2">
    <BaseButton size="sm" :variant="isLecturer ? 'primary' : 'light'" @click="kind = 'LECTURER'">{{ supervisorLabel('LECTURER') }}</BaseButton>
    <BaseButton size="sm" :variant="isLecturer ? 'light' : 'primary'" @click="kind = 'MENTOR'">{{ supervisorLabel('MENTOR') }}</BaseButton>
  </div>
  <ListToolbar :search="list.search.value" :filtering="list.filtering.value" placeholder="Tìm kiếm trong danh sách (mã SV, họ tên, nhóm...)" :export-path="plan && `/plans/${plan.id}/evaluations/export`" :export-query="filters" @search="list.set({ search: $event })" @clear="list.clear()">
    <FilterSelect v-if="groups && groups.data.length > 1" label="Tất cả nhóm" :options="groups.data.map((group) => ({ value: group.id, label: group.name }))" :model-value="list.filters.value.groupId" @update:model-value="list.set({ groupId: $event })" />
    <FilterSelect label="Tất cả tình trạng" :options="states" :model-value="list.filters.value.status" @update:model-value="list.set({ status: $event })" />
    <template v-if="isOpen" #actions>
      <BaseButton icon="save" variant="light" :disabled="!dirty.length" :pending="save.pending" @click="save.execute()">{{ t('Lưu nháp') }}<template v-if="dirty.length"> ({{ dirty.length }})</template></BaseButton>
      <template v-if="isLecturer">
        <BaseButton icon="lock" variant="gray" :disabled="!holdable.length" @click="hold(holdable)">{{ t('Tạm giữ') }}<template v-if="holdable.length"> ({{ holdable.length }})</template></BaseButton>
        <BaseButton icon="publish" :disabled="!picked.length" @click="publishRows(picked)">{{ t('Công bố') }}<template v-if="picked.length"> ({{ picked.length }})</template></BaseButton>
      </template>
    </template>
  </ListToolbar>
  <NoticeBox v-if="undecided.length">{{ t('Chưa công bố {count} sinh viên vì còn minh chứng bắt buộc đang chờ duyệt: {list}.', { count: undecided.length, list: undecided.join(', ') }) }}</NoticeBox>
  <NoticeBox v-if="data && !criteria.length">{{ t('Kế hoạch này không dùng điểm của phía bạn.') }}</NoticeBox>

  <section class="mb-[17px] overflow-hidden rounded-panel border border-line bg-surface shadow-panel">
    <LoadState v-if="!data" :error="error" />
    <EmptyState v-else-if="!rows.length">{{ t('Không có sinh viên nào phù hợp.') }}</EmptyState>
    <div v-else class="frame relative overflow-x-auto">
      <table class="gradebook table-lines text-sm">
        <thead>
          <tr>
            <th v-if="isLecturer" scope="col" class="w-10"><input type="checkbox" class="check" :checked="allPicked" :indeterminate="picked.length > 0 && !allPicked" :disabled="!publishable.length" :aria-label="t('Chọn mọi kết quả công bố được')" @change="pickAll" /></th>
            <th scope="col" class="text-left">{{ t('Sinh viên') }}</th>
            <th scope="col" class="number">{{ isLecturer ? t('Điểm giảng viên') : t('Điểm cơ sở') }}<span v-if="isLecturer" class="block font-semibold">{{ data.lecturerWeight }}%</span></th>
            <template v-if="isLecturer">
              <th scope="col" class="number">{{ t('Điểm cơ sở') }}<span class="block font-semibold">{{ data.mentorWeight }}%</span></th>
              <th scope="col" class="number">{{ t('Tổng kết') }}</th>
              <th scope="col" class="number">{{ t('Điểm chữ') }}</th>
              <th scope="col" class="number">{{ t('Xếp loại') }}</th>
            </template>
            <th scope="col" class="text-left">{{ t('Tình trạng') }}</th>
            <th scope="col" class="text-right">{{ t('Thao tác') }}</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="row in rows" :key="row.enrollmentId">
          <tr class="border-t border-row hover:bg-hover" :class="{ 'bg-brand-soft': chosen.includes(row.enrollmentId) && canPublish(row) }">
            <td v-if="isLecturer" class="pick">
              <input v-if="canPublish(row)" v-model="chosen" type="checkbox" class="check" :value="row.enrollmentId" :aria-label="t('Chọn {name}', { name: row.fullName })" />
            </td>
            <td class="student">
              <RouterLink :to="{ name: 'evaluation-detail', params: { id: row.enrollmentId }, query: isSuper ? { kind } : {} }" class="link text-base font-bold">{{ row.fullName }}</RouterLink>
              <span class="block text-muted">{{ row.studentCode }}<template v-if="row.groupName"> · {{ row.groupName }}</template></span>
            </td>
            <td class="figure font-bold" :data-label="isLecturer ? t('Điểm giảng viên') : t('Điểm cơ sở')">{{ formatScore(ownScore(row)) }}</td>
            <template v-if="isLecturer">
              <td class="figure" :data-label="t('Điểm cơ sở')">
                <b v-if="row.overall!.mentor.score !== null">{{ formatScore(row.overall!.mentor.score) }}</b>
                <span v-else class="text-muted">{{ row.overall!.mentor.status === 'SUBMITTED' ? t('Đã nộp, đang ẩn') : t('Chưa nộp') }}</span>
              </td>
              <td class="figure" :class="row.overall!.finalScore === null ? 'text-muted' : 'text-lg font-extrabold text-brand-ink'" :data-label="t('Tổng kết')">{{ formatScore(row.overall!.finalScore) }}</td>
              <td class="figure" :data-label="t('Điểm chữ')"><LetterGrade v-if="row.overall!.letter" :letter="row.overall!.letter" /><span v-else class="text-muted">—</span></td>
              <td class="figure whitespace-nowrap" :class="row.overall!.gradeLabel ? 'font-bold' : 'text-muted'" :data-label="t('Xếp loại')">{{ row.overall!.gradeLabel ?? '—' }}</td>
            </template>
            <td class="state">
              <StatusPill kind="score" :value="row.state" />
              <span v-if="row.overall?.holdReason" class="mt-1 block max-w-52 text-muted">{{ row.overall.holdReason }}</span>
              <span v-if="row.overall?.finalScore != null && row.state !== 'PUBLISHED' && row.overall.evidence !== 'COMPLETE'" class="mt-1 block max-w-52 text-accent-ink">
                {{ row.overall.evidence === 'WAITING' ? t('Chưa công bố được: minh chứng bắt buộc đang chờ duyệt') : t('Thiếu minh chứng bắt buộc') }}
              </span>
            </td>
            <td class="actions text-right">
              <div class="flex flex-wrap justify-end gap-2">
                <BaseButton v-if="row.canEdit" :icon="opened.has(keyOf(row)) ? 'collapse' : 'edit'" size="sm" variant="light" :aria-expanded="opened.has(keyOf(row))" @click="toggle(row)">{{ opened.has(keyOf(row)) ? t('Thu gọn') : t('Chấm điểm') }}</BaseButton>
                <template v-if="isLecturer && isOpen">
                  <BaseButton v-if="canPublish(row)" icon="publish" size="sm" @click="publishRows([row])">{{ t('Công bố') }}</BaseButton>
                  <BaseButton v-if="row.state === 'READY'" icon="lock" size="sm" variant="gray" @click="hold([row])">{{ t('Tạm giữ') }}</BaseButton>
                  <BaseButton v-if="row.state === 'PUBLISHED'" icon="sendBack" size="sm" variant="dangerLight" @click="recall(row)">{{ t('Thu hồi') }}</BaseButton>
                </template>
              </div>
            </td>
          </tr>
          <tr v-if="row.canEdit && opened.has(keyOf(row)) && drafts[keyOf(row)]" class="scoring">
            <td :colspan="isLecturer ? 9 : 4">
              <div class="sheet">
                <div class="criteria">
                  <label v-for="criterion in criteria" :key="criterion.id" class="criterion">
                    <span class="leading-snug font-semibold">{{ criterion.name }}</span>
                    <span class="field">
                      <input
                        v-model.number="drafts[keyOf(row)]!.scores[criterion.id]"
                        class="input score tabular-nums"
                        type="number" inputmode="decimal" min="0" :max="criterion.maxScore" step="0.01" placeholder="0"
                        :aria-label="`${row.fullName}: ${criterion.name}`"
                        @input="drafts[keyOf(row)]!.isDirty = true"
                      />
                      <span class="max" aria-hidden="true">/ {{ formatNumber(criterion.maxScore) }}</span>
                    </span>
                  </label>
                </div>
                <div class="outcome">
                  <div>
                    <span class="block text-muted">{{ t('Quy về thang 10') }}</span>
                    <strong class="block text-3xl leading-tight font-extrabold tabular-nums" :class="ownScore(row) === null ? 'text-muted' : 'text-brand-ink'">{{ formatScore(ownScore(row)) }}</strong>
                  </div>
                  <BaseButton icon="send" :disabled="ownScore(row) === null" @click="submit(row)">{{ t('Nộp điểm') }}</BaseButton>
                </div>
              </div>
            </td>
          </tr>
          </template>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.gradebook th, .gradebook td { padding: 11px 9px; }
/* Every heading starts on the same line, with the weight of a score under its name. */
.gradebook th { vertical-align: top; line-height: 1.4; }
.gradebook th.number { width: 102px; min-width: 102px; padding-inline: 4px; }
.gradebook th:first-child, .gradebook td:first-child { padding-left: 16px; }
.gradebook th:last-child, .gradebook td:last-child { padding-right: 16px; }
.student { min-width: 208px; }
.figure { text-align: center; font-variant-numeric: tabular-nums; }
/* The score sheet of one student: equal fields side by side, then what they add up to. */
.gradebook .scoring td { padding: 12px 16px 16px; }
/* The sheet keeps to the visible width while the table behind it scrolls sideways. */
.frame { container-type: inline-size; }
.sheet { position: sticky; left: 16px; display: flex; width: calc(100cqw - 32px); align-items: stretch; gap: 20px; padding: 16px 18px; border: 1px solid var(--color-hover-line); border-radius: 14px; background: var(--color-surface); box-shadow: var(--shadow-panel); }
.criteria { display: grid; flex: 1; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 14px 16px; }
.criterion { display: flex; flex-direction: column; justify-content: space-between; gap: 8px; }
.field { position: relative; display: block; }
.score { height: 46px; padding-right: 48px; font-size: 18px; font-weight: 700; appearance: textfield; }
.score::placeholder { font-weight: 400; opacity: 0.45; }
.score::-webkit-inner-spin-button, .score::-webkit-outer-spin-button { margin: 0; appearance: none; }
.max { position: absolute; top: 50%; right: 14px; transform: translateY(-50%); color: var(--color-muted); font-size: 14px; pointer-events: none; }
.outcome { display: flex; flex: none; align-items: center; gap: 20px; padding-left: 20px; border-left: 1px solid var(--color-line); }
@container (max-width: 860px) {
  .sheet { flex-direction: column; gap: 16px; }
  .outcome { justify-content: space-between; padding: 14px 0 0; border-top: 1px solid var(--color-line); border-left: 0; }
}
/* On a phone every student becomes a card, so nobody scrolls sideways to reach a field. */
@media (max-width: 700px) {
  .gradebook, .gradebook tbody { display: block; }
  .gradebook thead { display: none; }
  .gradebook tr { position: relative; display: block; padding: 14px 16px; }
  .gradebook td, .gradebook td:first-child, .gradebook td:last-child { display: block; padding: 5px 0; }
  .gradebook .pick { position: absolute; top: 16px; right: 16px; padding: 0; }
  .gradebook .student { padding-right: 36px; }
  .gradebook .figure { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .gradebook .figure::before { content: attr(data-label); font-size: 14px; font-weight: 400; color: var(--color-muted); text-align: left; }
  .gradebook td + td { border-left: 0; }
  .gradebook .scoring { padding-top: 0; }
  .gradebook .scoring td { padding: 0; }
  .sheet { position: static; width: auto; padding: 14px; }
  .criteria { grid-template-columns: 1fr; gap: 12px; }
  .criterion { flex-direction: row; align-items: center; gap: 12px; }
  .field { width: 124px; flex: none; }
  .gradebook .actions:has(button) { padding-top: 10px; }
}
</style>
