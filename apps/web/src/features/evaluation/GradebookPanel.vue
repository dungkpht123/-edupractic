<script setup lang="ts">
import { Megaphone, PencilLine } from '@lucide/vue';
import { computed, reactive, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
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
import RowActions from '@/components/RowActions.vue';
import SegmentedControl from '@/components/SegmentedControl.vue';
import StatusPill from '@/components/StatusPill.vue';
import { ask } from '@/composables/confirm';
import { confirmDiscard, useLeaveGuard } from '@/composables/leave';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { useListQuery } from '@/composables/useListQuery';
import { useResultActions } from '@/composables/useResultActions';
import { formatNumber, formatScore } from '@/lib/format';
import { t } from '@/lib/i18n';
import { optionsOf, supervisorLabel } from '@/lib/labels';
import { sideScore } from '@/lib/score';
import { copySheet, type Draft, isDirty, openClashes, refreshDraft, settle, startDraft, toSheet } from '@/lib/scoreSheet';
import { done, missing, sumOf, total, waiting } from '@/lib/stats';
import { useSessionStore } from '@/stores/session';
import SheetClashes from './SheetClashes.vue';

/** The gradebook of one side. The lecturer also sees the school's score and the result, and decides about publishing. */
const session = useSessionStore();
const { plan, planPath, isOpen } = useCurrentPlan();
const list = useListQuery(['status', 'groupId']);
const isSuper = computed(() => session.role === 'SUPER_ADMIN');
const kind = ref<SupervisorKind>(session.role === 'MENTOR' ? 'MENTOR' : 'LECTURER');
const isLecturer = computed(() => kind.value === 'LECTURER');
const filters = computed(() => ({ search: list.search.value, ...list.filters.value, ...(isSuper.value ? { kind: kind.value } : {}) }));
// Everyone on one screen: a supervisor looks after a few groups, not a whole intake.
const { data: loaded, error } = useApiQuery<EvaluationBoard>(planPath('/evaluations'), computed(() => ({ ...filters.value, page: 1, pageSize: 5000 })));
// The previous side stays in the query while the other one loads. Its rows have other columns, so they are not shown.
const data = computed(() => {
  const board = loaded.value;
  const isThisSide = board?.criteria.every((criterion) => criterion.evaluatorKind === kind.value) && board.data.every((row) => !!row.overall === isLecturer.value);
  return isThisSide ? board : undefined;
});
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

// The criteria of a student open under the row, so the table itself stays short.
const opened = reactive(new Set<string>());
// Scores being typed, beside what the server last had. A refetch brings the latest scores but leaves the changed fields alone.
interface RowDraft extends Draft { enrollmentId: string; kind: SupervisorKind; fullName: string }
const drafts = reactive<Record<string, RowDraft>>({});
const keyOf = (row: EvaluationRow) => `${kind.value}:${row.enrollmentId}`;
watch(data, (board) => {
  if (!board) return;
  for (const row of board.data) {
    const draft = drafts[keyOf(row)];
    const latest = toSheet(board.criteria.map(({ id }) => [id, row.scores[id]]), row);
    drafts[keyOf(row)] = {
      ...(draft && row.canEdit ? refreshDraft(draft, latest) : startDraft(latest)),
      enrollmentId: row.enrollmentId, kind: kind.value, fullName: row.fullName,
    };
    if (openClashes(drafts[keyOf(row)]!).length) opened.add(keyOf(row));
  }
}, { immediate: true });
const dirty = computed(() => Object.values(drafts).filter(isDirty));
const clashing = computed(() => dirty.value.filter((draft) => openClashes(draft).length));
const ready = computed(() => dirty.value.filter((draft) => !openClashes(draft).length));
const ownScore = (row: EvaluationRow) => {
  if (!row.canEdit) return row.totalScore;
  const typed = criteria.value.map(({ id }) => drafts[keyOf(row)]?.typed.scores[id]);
  return typed.length && typed.every((score) => typeof score === 'number') ? sideScore(typed as number[], criteria.value.map(({ maxScore }) => maxScore)) : null;
};

const toggle = (row: EvaluationRow) => { if (!opened.delete(keyOf(row))) opened.add(keyOf(row)); };

const toSend = ({ typed, saved, kind: side }: RowDraft) => ({ ...copySheet(typed), version: saved.version, ...(isSuper.value ? { kind: side } : {}) });
const save = useAction(async () => {
  const failures: unknown[] = [];
  for (const { enrollmentId, kind: side } of [...ready.value]) {
    // Looked up each time, because a refetch replaces the drafts while this runs.
    const key = `${side}:${enrollmentId}`;
    if (openClashes(drafts[key]!).length) continue;
    const sent = toSend(drafts[key]!);
    try {
      const { version } = await api.put<{ version: string }>(`/enrollments/${enrollmentId}/evaluation`, sent);
      Object.assign(drafts[key]!, { saved: { scores: sent.scores, comment: sent.comment, version }, clashes: [] });
    } catch (cause) {
      failures.push(cause);
    }
  }
  if (failures.length) throw failures[0];
}, { success: 'Đã lưu điểm nháp.' });
let saving: Promise<void> | undefined;
/** A second call waits for the save that is already running. */
const saveAll = () => (saving ??= save.execute().finally(() => { saving = undefined; }));
const submit = (row: EvaluationRow) => {
  // Exactly what the question shows is handed in, also when newer scores arrive while it is open.
  const sent = toSend(drafts[keyOf(row)]!);
  ask({
    title: t('Nộp điểm'),
    message: t('Nộp điểm {score} của {name}? Sau khi nộp, chỉ cán bộ quản lý mới mở lại được.', { name: row.fullName, score: formatScore(ownScore(row)) }),
    confirmLabel: t('Nộp điểm'), success: 'Đã nộp điểm.',
    run: async () => {
      await api.post(`/enrollments/${row.enrollmentId}/evaluation/submit`, sent);
      Object.assign(drafts[keyOf(row)]!, startDraft(drafts[keyOf(row)]!.typed));
    },
  });
};
// Leaving saves what was typed. What cannot be saved is only dropped when the user says so.
useLeaveGuard(async () => {
  if (ready.value.length) await saveAll();
  if (!dirty.value.length) return true;
  if (!(await confirmDiscard(t('Còn điểm của {count} sinh viên chưa lưu được. Rời trang sẽ mất phần này.', { count: dirty.value.length })))) return false;
  for (const draft of dirty.value) Object.assign(draft, startDraft(draft.saved));
  return true;
});

const canPublish = (row: EvaluationRow) => isOpen.value && (row.state === 'READY' || row.state === 'HELD') && row.overall?.evidence !== 'WAITING';
const chosen = ref<string[]>([]);
/** A result on hold is left out (BR-33). It is published from its own row, after a question that names the reason. */
const canPick = (row: EvaluationRow) => canPublish(row) && row.state === 'READY';
const publishable = computed(() => rows.value.filter(canPick));
const picked = computed(() => publishable.value.filter((row) => chosen.value.includes(row.enrollmentId)));
const allPicked = computed(() => picked.value.length > 0 && picked.value.length === publishable.value.length);
const pickAll = () => { chosen.value = allPicked.value ? [] : publishable.value.map((row) => row.enrollmentId); };
const publishRows = (some: EvaluationRow[]) => publish(some.map((row) => ({ ...row, holdReason: row.overall?.holdReason })), some.filter((row) => row.overall?.evidence === 'MISSING').length);
</script>

<template>
  <PlanSummary :stats="stats" />
  <p class="mb-3 px-1 text-base leading-relaxed text-muted">
    {{ isLecturer
      ? t('Bấm tên sinh viên để xem từng tiêu chí và ghi nhận xét. Điểm cơ sở hiện ra sau khi bạn nộp điểm. Sinh viên chỉ thấy kết quả khi bạn công bố.')
      : t('Bạn chấm phần điểm của cơ sở. Bấm Chấm điểm để nhập điểm, bấm tên sinh viên để xem từng tiêu chí và ghi nhận xét. Giảng viên phụ trách nhóm quyết định công bố kết quả.') }}
  </p>
  <SegmentedControl v-if="isSuper" v-model="kind" class="mb-3" :options="[{ value: 'LECTURER', label: supervisorLabel('LECTURER') }, { value: 'MENTOR', label: supervisorLabel('MENTOR') }]" />
  <ListToolbar :search="list.search.value" :filtering="list.filtering.value" placeholder="Tìm kiếm trong danh sách (mã SV, họ tên, nhóm...)" :export-path="plan && `/plans/${plan.id}/evaluations/export`" :export-query="filters" @search="list.set({ search: $event })" @clear="list.clear()">
    <FilterSelect v-if="groups && groups.data.length > 1" label="Tất cả nhóm" :options="groups.data.map((group) => ({ value: group.id, label: group.name }))" :model-value="list.filters.value.groupId" @update:model-value="list.set({ groupId: $event })" />
    <FilterSelect label="Tất cả tình trạng" :options="states" :model-value="list.filters.value.status" @update:model-value="list.set({ status: $event })" />
    <template v-if="isOpen" #actions>
      <BaseButton v-if="ready.length" icon="save" variant="light" :pending="save.pending" @click="saveAll()">{{ t('Lưu nháp') }} ({{ ready.length }})</BaseButton>
      <template v-if="isLecturer">
        <BaseButton v-if="picked.length" icon="lock" variant="gray" @click="hold(picked)">{{ t('Tạm giữ') }} ({{ picked.length }})</BaseButton>
        <BaseButton icon="publish" :disabled="!picked.length" @click="publishRows(picked)">{{ t('Công bố') }}<template v-if="picked.length"> ({{ picked.length }})</template></BaseButton>
      </template>
    </template>
  </ListToolbar>
  <NoticeBox v-if="clashing.length">{{ t('Điểm vừa được lưu ở nơi khác, cần chọn giá trị giữ lại: {list}.', { list: clashing.map((draft) => draft.fullName).join(', ') }) }}</NoticeBox>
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
            <th scope="col" class="w-px">{{ t('Thao tác') }}</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="row in rows" :key="row.enrollmentId">
          <tr class="border-t border-row hover:bg-hover" :class="{ 'bg-brand-soft': chosen.includes(row.enrollmentId) && canPick(row) }">
            <td v-if="isLecturer" class="pick">
              <input v-if="canPick(row)" v-model="chosen" type="checkbox" class="check" :value="row.enrollmentId" :aria-label="t('Chọn {name}', { name: row.fullName })" />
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
            <td class="actions">
              <RowActions
                :actions="[
                  row.canEdit && { label: opened.has(keyOf(row)) ? t('Thu gọn') : t('Chấm điểm'), icon: opened.has(keyOf(row)) ? 'collapse' : 'edit', run: () => toggle(row), isExpanded: opened.has(keyOf(row)) },
                  isLecturer && canPublish(row) && { label: t('Công bố'), icon: 'publish', run: () => publishRows([row]), isNext: true },
                  isLecturer && isOpen && row.state === 'READY' && { label: t('Tạm giữ'), icon: 'lock', run: () => hold([row]) },
                  isLecturer && isOpen && row.state === 'PUBLISHED' && { label: t('Thu hồi'), icon: 'sendBack', run: () => recall(row), isDanger: true },
                ]"
              />
            </td>
          </tr>
          <tr v-if="row.canEdit && opened.has(keyOf(row)) && drafts[keyOf(row)]" class="scoring">
            <td :colspan="isLecturer ? 9 : 4">
              <SheetClashes class="clashes" :draft="drafts[keyOf(row)]!" :criteria="criteria" @settle="(field, takeTheirs) => settle(drafts[keyOf(row)]!, field, takeTheirs)" />
              <div class="sheet">
                <div class="criteria">
                  <label v-for="criterion in criteria" :key="criterion.id" class="criterion">
                    <span class="leading-snug font-semibold">{{ criterion.name }}</span>
                    <span class="field">
                      <input
                        v-model.number="drafts[keyOf(row)]!.typed.scores[criterion.id]"
                        class="input score tabular-nums"
                        type="number" inputmode="decimal" min="0" :max="criterion.maxScore" step="0.01" placeholder="0"
                        :aria-label="`${row.fullName}: ${criterion.name}`"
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
                  <BaseButton icon="send" :disabled="ownScore(row) === null || openClashes(drafts[keyOf(row)]!).length > 0" @click="submit(row)">{{ t('Nộp điểm') }}</BaseButton>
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
.clashes { position: sticky; left: 16px; width: calc(100cqw - 32px); margin-bottom: 12px; }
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
  .clashes { position: static; width: auto; }
  .criteria { grid-template-columns: 1fr; gap: 12px; }
  .criterion { flex-direction: row; align-items: center; gap: 12px; }
  .field { width: 124px; flex: none; }
  .gradebook .actions:not(:has(button)) { display: none; }
  .gradebook .actions:has(button) { padding-top: 10px; }
}
</style>
