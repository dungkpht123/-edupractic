<script setup lang="ts">
import { ClipboardCheck, MessageSquare, Star, ThumbsUp, Users } from '@lucide/vue';
import { computed, ref } from 'vue';
import { downloadFile } from '@/api/client';
import { errorMessage } from '@/api/error';
import type { SiteCriterion, SiteRatingList, SiteRatingRow } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BaseModal from '@/components/BaseModal.vue';
import BasePanel from '@/components/BasePanel.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import DetailList from '@/components/DetailList.vue';
import EmptyState from '@/components/EmptyState.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import LoadState from '@/components/LoadState.vue';
import NoticeBox from '@/components/NoticeBox.vue';
import { toast } from '@/composables/toast';
import { useApiQuery } from '@/composables/useApiQuery';
import { useListQuery } from '@/composables/useListQuery';
import { formatDateTime, formatNumber } from '@/lib/format';
import { t, type Label } from '@/lib/i18n';
import { allRoles, roleLabel, roleShort } from '@/lib/labels';
import ColumnChart, { type ChartColumn } from './ColumnChart.vue';
import PieChart, { type Slice } from './PieChart.vue';
import RadarChart from './RadarChart.vue';
import { agree, criterionLabel, formatAverage, formatShare, groupScoresOf, siteCriteria, starLabels } from './survey';

const list = useListQuery(['role', 'from', 'to'] as const);
const { data: ratings, error } = useApiQuery<SiteRatingList>('/site-ratings', list.params);
const summary = computed(() => ratings.value?.summary);
const participation = computed(() => ratings.value?.participation);
const roleOptions = computed(() => allRoles.map((value) => ({ value, label: roleShort(value) })));

/** The best level comes first. A level keeps its color in every chart. */
const levels = [5, 4, 3, 2, 1];
const levelSlices = (stars: readonly number[], labels: Label[], detail: (count: number) => string): Slice[] =>
  levels.map((level) => {
    const count = stars[level - 1] ?? 0;
    return { key: String(level), label: `${level} – ${t(labels[level - 1]!)}`, count, detail: detail(count), color: `var(--level-${level})`, ink: `var(--level-${level}-ink)` };
  });
const ratingCount = (count: number) => t('{count} phiếu', { count: formatNumber(count) });
const scoreCount = (count: number) => t('{count} lượt chấm', { count: formatNumber(count) });

const satisfaction = computed(() => levelSlices(summary.value?.stars ?? [], starLabels, ratingCount));
const participationSlices = computed((): Slice[] => {
  const { rated, total } = participation.value!;
  const people = (count: number) => t('{count} người', { count: formatNumber(count) });
  return [
    { key: 'rated', label: t('Đã gửi đánh giá'), count: rated, detail: people(rated), color: 'var(--color-brand)', ink: '#fff' },
    { key: 'waiting', label: t('Chưa gửi đánh giá'), count: total - rated, detail: people(total - rated), color: 'var(--waiting)', ink: 'var(--color-ink)' },
  ];
});
const groupCharts = computed(() => groupScoresOf(summary.value).map((group) => ({ ...group, slices: levelSlices(group.stars, agree, scoreCount) })));

const criteria = computed(() => siteCriteria.map((criterion, index) => ({
  criterion, number: index + 1, label: t(criterionLabel[criterion]), value: summary.value?.criteria.find((row) => row.criterion === criterion)?.average ?? 0,
})));
const criteriaOf = (keys: readonly SiteCriterion[]) => criteria.value.filter((row) => keys.includes(row.criterion));
const highest = computed(() => Math.max(...criteria.value.map((row) => row.value)));
const lowest = computed(() => Math.min(...criteria.value.map((row) => row.value)));
/** A mark shared by many criteria singles out nothing, so it shows on three at most. */
const markOf = (value: number): Label | null => {
  if (highest.value === lowest.value || criteria.value.filter((row) => row.value === value).length > 3) return null;
  return value === highest.value ? 'Cao nhất' : value === lowest.value ? 'Thấp nhất' : null;
};

/** Levels 4 and 5 count as good, 1 and 2 as bad. */
const good = (stars: readonly number[]) => stars[3]! + stars[4]!;
const bad = (stars: readonly number[]) => stars[0]! + stars[1]!;
// What each chart says, in one sentence. Nothing is said when a tie leaves nothing to say.
const satisfactionNote = computed(() => {
  const { stars, count } = summary.value!;
  return t('{good} hài lòng (mức 4–5), {bad} không hài lòng (mức 1–2).', { good: formatShare(good(stars), count), bad: formatShare(bad(stars), count) });
});
/** Names the best and the worst, ties included. */
function rankNote(rows: { label: string; average: number | null }[]): string {
  const averages = rows.map((row) => row.average).filter((value) => value !== null);
  const [top, last] = [Math.max(...averages), Math.min(...averages)];
  if (!averages.length || top === last) return '';
  const namesAt = (value: number) => rows.filter((row) => row.average === value).map((row) => row.label).join('; ');
  return t('Cao nhất: {top} ({topScore}/5). Thấp nhất: {last} ({lastScore}/5).', {
    top: namesAt(top), topScore: formatAverage(top), last: namesAt(last), lastScore: formatAverage(last),
  });
}
const groupNote = computed(() => rankNote(groupCharts.value.map((group) => ({ label: t(group.title), average: group.average }))));

const roleShares = computed(() => (participation.value?.roles ?? [])
  .map((row) => ({ ...row, share: row.rated / row.total }))
  .sort((a, b) => b.share - a.share || b.total - a.total));
const rankedCriteria = computed(() => criteria.value
  .map((row): ChartColumn => ({ key: row.criterion, label: `${row.number}. ${row.label}`, value: row.value, flagged: markOf(row.value) === 'Thấp nhất' }))
  .sort((a, b) => b.value - a.value));
const criteriaNote = computed(() => {
  const weak = criteria.value.filter((row) => markOf(row.value) === 'Thấp nhất');
  return weak.length ? t('Nên ưu tiên cải thiện: {names} ({score}/5).', { names: weak.map((row) => row.label).join('; '), score: formatAverage(lowest.value) }) : '';
});

/** One chart at a time, or all of them when nothing is chosen. */
const charts = { ring: 'Phân bố mức độ hài lòng', participation: 'Tỷ lệ người tham gia đánh giá', roleShares: 'Tỷ lệ đánh giá theo vai trò', groups: 'Mức độ đồng ý theo nhóm tiêu chí', radar: 'Điểm trung bình của 12 tiêu chí', ranking: 'Xếp hạng 12 tiêu chí' } as const;
type Chart = keyof typeof charts;
const chosen = ref('');
const chartOptions = computed(() => (Object.keys(charts) as Chart[]).map((value) => ({ value, label: t(charts[value]) })));
const shows = (chart: Chart) => !chosen.value || chosen.value === chart;

const viewing = ref<SiteRatingRow | null>(null);
const columns: Column[] = [
  { key: 'fullName', label: 'Người gửi' },
  { key: 'role', label: 'Vai trò' },
  { key: 'stars', label: 'Hài lòng chung', align: 'center' },
  { key: 'average', label: 'Điểm trung bình', align: 'center' },
  { key: 'comment', label: 'Góp ý' },
  { key: 'updatedAt', label: 'Thời điểm', nowrap: true },
  { key: 'actions', label: 'Thao tác', align: 'right' },
];
const exporting = ref(false);

async function exportExcel() {
  if (exporting.value) return;
  exporting.value = true;
  try {
    await downloadFile('/site-ratings/export', 'Danh-gia-gop-y.xlsx', { ...list.params.value, format: 'xlsx' });
  } catch (cause) {
    toast(errorMessage(cause), 'error');
  } finally {
    exporting.value = false;
  }
}
</script>

<template>
  <div class="charts">
    <BasePanel :title="t('Thống kê đánh giá hệ thống')" :description="t('Tổng hợp ý kiến của người dùng. Bộ lọc áp dụng cho mọi số liệu và biểu đồ bên dưới.')">
      <ListToolbar
        :search="list.search.value"
        :filtering="list.filtering.value || !!list.search.value"
        placeholder="Tìm theo tên, tài khoản hoặc góp ý"
        @search="list.set({ search: $event })"
        @clear="list.clear()"
      >
        <FilterSelect label="Tất cả vai trò" :model-value="list.filters.value.role" :options="roleOptions" @update:model-value="list.set({ role: $event })" />
        <input class="input h-10 w-[148px]" type="date" :aria-label="t('Từ ngày')" :value="list.filters.value.from" @change="list.set({ from: ($event.target as HTMLInputElement).value })" />
        <input class="input h-10 w-[148px]" type="date" :aria-label="t('Đến ngày')" :value="list.filters.value.to" :min="list.filters.value.from || undefined" @change="list.set({ to: ($event.target as HTMLInputElement).value })" />
        <template #actions>
          <BaseButton variant="light" :pending="exporting" @click="exportExcel"><ClipboardCheck :size="16" />{{ t('Xuất Excel') }}</BaseButton>
        </template>
      </ListToolbar>
      <LoadState v-if="!summary || error" :error="error" />
      <EmptyState v-else-if="summary.count === 0">{{ t(list.filtering.value || list.search.value ? 'Không có đánh giá nào phù hợp.' : 'Chưa có đánh giá nào.') }}</EmptyState>
      <div v-else class="stat-grid">
        <div class="stat-card"><Users :size="18" /><p>{{ t('Tỷ lệ đánh giá') }}</p><b>{{ `${formatNumber(participation!.rated)}/${formatNumber(participation!.total)}` }}</b><small>{{ t('{share} số người trong hệ thống.', { share: formatShare(participation!.rated, participation!.total) }) }}</small></div>
        <div class="stat-card"><Star :size="18" /><p>{{ t('Điểm trung bình') }}</p><b>{{ `${formatAverage(summary.average)}/5` }}</b></div>
        <div class="stat-card"><ThumbsUp :size="18" /><p>{{ t('Tỷ lệ hài lòng') }}</p><b>{{ summary.satisfaction == null ? '—' : formatShare(good(summary.stars), summary.count) }}</b><small>{{ t('Tỷ lệ đánh giá 4 hoặc 5 sao.') }}</small></div>
        <div class="stat-card"><MessageSquare :size="18" /><p>{{ t('Ý kiến đóng góp') }}</p><b>{{ formatNumber(summary.comments) }}</b></div>
      </div>
      <NoticeBox v-if="participation && !error" class="mt-3 !mb-0">{{ t('Tỷ lệ đánh giá: {rated}/{total} người ({share}) trong toàn hệ thống.', { rated: formatNumber(participation.rated), total: formatNumber(participation.total), share: formatShare(participation.rated, participation.total) }) }}</NoticeBox>
    </BasePanel>

    <template v-if="summary && !error && summary.count > 0">
      <div class="mb-4 flex flex-wrap items-center gap-2.5">
        <h2 class="text-xl font-bold">{{ t('Biểu đồ') }}</h2>
        <FilterSelect v-model="chosen" label="Tất cả biểu đồ" :options="chartOptions" />
      </div>
      <div v-if="shows('ring') || shows('participation')" class="pair" :class="{ single: chosen }">
        <BasePanel v-if="shows('ring')" :title="t('Phân bố mức độ hài lòng')" :description="t('Mỗi phần là tỷ lệ phiếu theo mức độ hài lòng chung. Số ở giữa là điểm trung bình.')">
          <p class="note">{{ satisfactionNote }}</p>
          <PieChart :slices="satisfaction" :label="t('Phân bố mức độ hài lòng')" legend>
            <b class="text-4xl">{{ formatAverage(summary.average) }}</b><span class="text-sm text-muted">{{ t('trên 5 điểm') }}</span>
          </PieChart>
        </BasePanel>
        <BasePanel v-if="shows('participation') && participation" :title="t('Tỷ lệ người tham gia đánh giá')" :description="t('Số người đã đánh giá trên tổng số người trong hệ thống. Không thay đổi theo bộ lọc.')">
          <PieChart :slices="participationSlices" :label="t('Tỷ lệ người tham gia đánh giá')" legend>
            <b class="text-4xl">{{ formatNumber(participation.rated) }}</b><span class="text-sm text-muted">{{ t('trên {total} người', { total: formatNumber(participation.total) }) }}</span>
          </PieChart>
        </BasePanel>
      </div>

      <BasePanel v-if="shows('roleShares')" :title="t('Tỷ lệ đánh giá theo vai trò')" :description="t('Số người đã đánh giá trên tổng số người của từng vai trò, xếp từ cao xuống thấp. Không thay đổi theo bộ lọc.')">
        <ul class="role-shares">
          <li v-for="row in roleShares" :key="row.role">
            <span>{{ roleShort(row.role) }}</span>
            <span class="bar-track" aria-hidden="true"><span :style="{ width: `${row.share * 100}%` }" /></span>
            <span class="people">{{ t('{rated}/{total} người', { rated: formatNumber(row.rated), total: formatNumber(row.total) }) }}</span>
            <b>{{ formatShare(row.rated, row.total) }}</b>
          </li>
        </ul>
      </BasePanel>

      <BasePanel v-if="shows('groups')" :title="t('Mức độ đồng ý theo nhóm tiêu chí')" :description="t('Mỗi vòng gồm mọi lượt chấm của 3 tiêu chí trong nhóm. Số ở giữa là điểm trung bình.')">
        <p v-if="groupNote" class="note">{{ groupNote }}</p>
        <ul class="level-legend">
          <li v-for="level in levels" :key="level"><span :style="{ background: `var(--level-${level})` }" aria-hidden="true" />{{ level }} – {{ t(agree[level - 1]!) }}</li>
        </ul>
        <div class="group-grid">
          <figure v-for="group in groupCharts" :key="group.title">
            <PieChart :slices="group.slices" :label="t(group.title)">
              <b class="text-3xl">{{ formatAverage(group.average) }}</b><span class="text-sm text-muted">{{ t('trên 5 điểm') }}</span>
            </PieChart>
            <figcaption>{{ t(group.title) }}<span>{{ t('{share} đồng ý (mức 4–5)', { share: formatShare(good(group.stars), group.total) }) }}</span></figcaption>
          </figure>
        </div>
        <details>
          <summary class="link">{{ t('Xem bảng số liệu') }}</summary>
          <div class="overflow-x-auto">
            <table class="figures">
              <thead>
                <tr>
                  <th>{{ t('Nhóm tiêu chí') }}</th>
                  <th v-for="level in levels" :key="level">{{ level }} – {{ t(agree[level - 1]!) }}</th>
                  <th>{{ t('Số lượt chấm') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="group in groupCharts" :key="group.title">
                  <th>{{ t(group.title) }}</th>
                  <td v-for="slice in group.slices" :key="slice.key">{{ formatNumber(slice.count) }} ({{ formatShare(slice.count, group.total) }})</td>
                  <td>{{ formatNumber(group.total) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </details>
      </BasePanel>

      <BasePanel v-if="shows('radar')" :title="t('Điểm trung bình của 12 tiêu chí')" :description="t('Mỗi số trên biểu đồ là một tiêu chí ở danh sách bên cạnh. Điểm càng xa tâm càng cao, vòng ngoài cùng là 5 điểm.')">
        <p v-if="criteriaNote" class="note">{{ criteriaNote }}</p>
        <div class="radar-row">
          <RadarChart :points="criteria" :label="t('Điểm trung bình của 12 tiêu chí')" />
          <div class="criteria">
            <section v-for="group in groupCharts" :key="group.title">
              <h3>{{ t(group.title) }}<b>{{ `${formatAverage(group.average)}/5` }}</b></h3>
              <ul>
                <li v-for="row in criteriaOf(group.criteria)" :key="row.criterion">
                  <span class="number">{{ row.number }}</span>
                  <div>
                    <span>{{ row.label }} <small v-if="markOf(row.value)" :class="row.value === highest ? 'high' : 'low'">{{ t(markOf(row.value)!) }}</small></span>
                    <span class="bar-track"><span :style="{ width: `${(row.value / 5) * 100}%` }" /></span>
                  </div>
                  <b>{{ formatAverage(row.value) }}</b>
                </li>
              </ul>
            </section>
          </div>
        </div>
      </BasePanel>

      <BasePanel v-if="shows('ranking')" :title="t('Xếp hạng 12 tiêu chí')" :description="t('Điểm trung bình xếp từ cao xuống thấp. Cột màu cam là tiêu chí thấp nhất.')">
        <ColumnChart :columns="rankedCriteria" :label="t('Xếp hạng 12 tiêu chí')" />
      </BasePanel>
    </template>

    <BasePanel :title="t('Danh sách phản hồi người dùng')">
      <DataTable :columns="columns" :data="ratings" :error="error" :row-key="(row: SiteRatingRow) => row.id" :min-width="860" empty="Không có đánh giá nào phù hợp." @page="list.setPage" @page-size="list.setPageSize">
        <template #fullName="{ row }"><b>{{ row.fullName }}</b><br /><span class="text-muted">{{ row.username }}</span></template>
        <template #role="{ row }">{{ roleShort(row.role) }}</template>
        <template #stars="{ row }">{{ row.stars }}</template>
        <template #average="{ row }">{{ formatAverage(row.average) }}</template>
        <template #comment="{ row }">{{ row.comment || '—' }}</template>
        <template #updatedAt="{ row }">{{ formatDateTime(row.updatedAt) }}</template>
        <template #actions="{ row }">
          <BaseButton size="sm" variant="light" @click="viewing = row">{{ t('Chi tiết') }}</BaseButton>
        </template>
      </DataTable>
    </BasePanel>

    <BaseModal v-if="viewing" :title="t('Chi tiết đánh giá')" wide @close="viewing = null">
      <DetailList
        :items="[
          { label: 'Người gửi', value: `${viewing.fullName} (${viewing.username})` },
          { label: 'Vai trò', value: roleLabel(viewing.role) },
          { label: 'Hài lòng chung', value: `${viewing.stars}/5` },
          { label: 'Điểm trung bình', value: `${formatAverage(viewing.average)}/5` },
          { label: 'Thời điểm', value: formatDateTime(viewing.updatedAt) },
          { label: 'Góp ý', value: viewing.comment, full: true },
        ]"
      />
      <ul class="detail-scores">
        <li v-for="criterion in siteCriteria" :key="criterion">
          <span>{{ siteCriteria.indexOf(criterion) + 1 }}. {{ t(criterionLabel[criterion]) }}</span>
          <b>{{ viewing.scores.find((score) => score.criterion === criterion)?.stars ?? '—' }}/5</b>
        </li>
      </ul>
      <template #actions>
        <BaseButton variant="gray" @click="viewing = null">{{ t('Đóng') }}</BaseButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
/* Checked for color blindness against both surfaces. Levels run from red over gray to blue. */
.charts {
  --level-1: #c0392b; --level-2: #f0935f; --level-3: #d3dad6; --level-4: #6bb0ea; --level-5: #1f5fae;
  --level-1-ink: #fff; --level-2-ink: #14201a; --level-3-ink: #14201a; --level-4-ink: #14201a; --level-5-ink: #fff;
  --waiting: #cfdad4;
}
[data-theme='dark'] .charts {
  --level-1: #d63d32; --level-5: #3275cc;
  --waiting: #2b5a4e;
}
.pair { display: grid; gap: 0 17px; }
.stat-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.stat-card { padding: 12px 14px; border: 1px solid var(--color-line); border-radius: 14px; background: var(--color-brand-soft); }
.stat-card p, .stat-card small { color: var(--color-muted); }
.stat-card svg { color: var(--color-brand-ink); }
.stat-card b { display: block; margin-top: 4px; font-size: 22px; }
.bar-track { display: block; height: 6px; margin-top: 6px; overflow: hidden; border-radius: 999px; background: var(--color-track); }
.bar-track span { display: block; height: 100%; border-radius: inherit; background: var(--color-brand); }
.role-shares li { display: grid; grid-template-columns: minmax(0, 1fr) auto 62px; align-items: center; gap: 8px 14px; padding: 11px 0; border-bottom: 1px solid var(--color-row); font-size: 14px; }
.role-shares li:last-child { border-bottom: 0; }
.role-shares .bar-track { grid-row: 2; grid-column: 1 / -1; height: 14px; margin-top: 0; }
.role-shares .people { color: var(--color-muted); font-variant-numeric: tabular-nums; }
.role-shares b { text-align: right; font-size: 16px; font-variant-numeric: tabular-nums; }
.detail-scores { display: grid; gap: 8px; margin-top: 16px; }
.detail-scores li { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--color-line); }
.detail-scores b { color: var(--color-brand-ink); white-space: nowrap; }
.level-legend { display: flex; flex-wrap: wrap; gap: 8px 18px; margin-bottom: 18px; font-size: 13px; }
.level-legend li { display: flex; align-items: center; gap: 7px; }
.level-legend span { width: 12px; height: 12px; border-radius: 4px; }
.group-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 22px; }
.group-grid :deep(.plot) { max-width: 190px; }
figcaption { margin-top: 10px; text-align: center; font-weight: 700; }
figcaption span { display: block; margin-top: 3px; color: var(--color-muted); font-size: 13px; font-weight: 400; }
.note { margin-bottom: 18px; padding: 9px 13px; border-left: 3px solid var(--color-brand); border-radius: 0 10px 10px 0; background: var(--color-head); font-weight: 600; line-height: 1.5; }
details { margin-top: 18px; font-size: 13px; }
.figures { width: 100%; min-width: 760px; margin-top: 10px; border-collapse: collapse; }
.figures :is(th, td) { padding: 9px 10px; border-bottom: 1px solid var(--color-row); text-align: right; font-variant-numeric: tabular-nums; }
.figures th:first-child { text-align: left; }
.figures thead th { background: var(--color-head); color: var(--color-muted); font-weight: 600; }
.radar-row { display: grid; align-items: center; gap: 20px; }
.criteria { display: grid; gap: 18px 28px; }
.criteria h3 { display: flex; justify-content: space-between; gap: 10px; padding-bottom: 7px; border-bottom: 1px solid var(--color-line); font-size: 14px; font-weight: 700; }
.criteria h3 b { color: var(--color-brand-ink); }
.criteria li {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  padding: 7px 4px;
  border-bottom: 1px solid var(--color-row);
  font-size: 13px;
}
.criteria li:last-child { border-bottom: 0; }
.criteria b { font-variant-numeric: tabular-nums; }
.number { display: grid; width: 24px; height: 24px; place-items: center; border-radius: 999px; background: var(--color-neutral); color: var(--color-neutral-ink); font-size: 12px; font-weight: 700; }
.criteria small { margin-left: 4px; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; white-space: nowrap; }
.high { background: var(--color-brand-soft); color: var(--color-brand-ink); }
.low { background: var(--color-accent-soft); color: var(--color-accent-ink); }
@media (min-width: 720px) {
  .stat-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .role-shares li { grid-template-columns: 150px minmax(0, 1fr) 120px 62px; }
  .role-shares .bar-track { grid-row: auto; grid-column: auto; }
  .role-shares .people { text-align: right; }
}
@media (min-width: 1051px) {
  .criteria { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pair:not(.single) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .radar-row { grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); }
}
</style>
