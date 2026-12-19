<script setup lang="ts">
import { ClipboardCheck, MessageSquare, Star, ThumbsUp, Users } from '@lucide/vue';
import { computed, reactive, ref, watch } from 'vue';
import { api, downloadFile } from '@/api/client';
import { errorMessage } from '@/api/error';
import type { SiteCriterion, SiteRating, SiteRatingList, SiteRatingRow } from '@/api/types';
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
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { useListQuery } from '@/composables/useListQuery';
import { formatDateTime, formatNumber } from '@/lib/format';
import { t, type Label } from '@/lib/i18n';
import { allRoles, roleLabel, roleShort } from '@/lib/labels';
import { useSessionStore } from '@/stores/session';

const agree: Label[] = ['Rất không đồng ý', 'Không đồng ý', 'Trung lập', 'Đồng ý', 'Hoàn toàn đồng ý'];
const starLabels: Label[] = ['Rất không hài lòng', 'Không hài lòng', 'Bình thường', 'Hài lòng', 'Rất hài lòng'];
const siteCriteria: SiteCriterion[] = ['LOOK', 'LAYOUT', 'EASE', 'FIT', 'CLEAR', 'FLOW', 'SPEED', 'STABLE', 'ACCURATE', 'TIME', 'EFFECT', 'REUSE'];
const criterionLabel: Record<SiteCriterion, Label> = {
  LOOK: 'Giao diện đẹp, trực quan và khoa học',
  LAYOUT: 'Các chức năng được bố trí hợp lý',
  EASE: 'Hệ thống dễ sử dụng',
  FIT: 'Các chức năng đáp ứng nhu cầu kiến tập',
  CLEAR: 'Thông tin được trình bày rõ ràng, đầy đủ',
  FLOW: 'Quy trình thực hiện nghiệp vụ thuận tiện',
  SPEED: 'Tốc độ tải trang và xử lý nhanh',
  STABLE: 'Hệ thống hoạt động ổn định',
  ACCURATE: 'Thông tin hiển thị chính xác',
  TIME: 'Hệ thống giúp tiết kiệm thời gian',
  EFFECT: 'Hệ thống nâng cao hiệu quả kiến tập',
  REUSE: 'Mong muốn tiếp tục sử dụng hệ thống',
};
const groups: { title: Label; criteria: SiteCriterion[] }[] = [
  { title: 'Giao diện và trải nghiệm', criteria: ['LOOK', 'LAYOUT', 'EASE'] },
  { title: 'Chức năng và nghiệp vụ', criteria: ['FIT', 'CLEAR', 'FLOW'] },
  { title: 'Hiệu năng hệ thống', criteria: ['SPEED', 'STABLE', 'ACCURATE'] },
  { title: 'Hiệu quả sử dụng', criteria: ['TIME', 'EFFECT', 'REUSE'] },
];
const emptyScores = (): Record<SiteCriterion, number> => ({
  LOOK: 0, LAYOUT: 0, EASE: 0, FIT: 0, CLEAR: 0, FLOW: 0, SPEED: 0, STABLE: 0, ACCURATE: 0, TIME: 0, EFFECT: 0, REUSE: 0,
});

const session = useSessionStore();
const canSeeAll = computed(() => session.acts('ADMIN', 'SUPER_ADMIN'));
const viewing = ref<SiteRatingRow | null>(null);
const roleOptions = computed(() => allRoles.map((value) => ({ value, label: roleShort(value) })));

const { data: mine, error } = useApiQuery<{ rating: SiteRating | null }>('/site-ratings/mine');
const scores = reactive(emptyScores());
const overall = ref(0);
const hover = ref(0);
const comment = ref('');
const thanks = ref(false);
watch(mine, (value) => {
  for (const criterion of siteCriteria) scores[criterion] = value?.rating?.scores.find((row) => row.criterion === criterion)?.stars ?? 0;
  overall.value = value?.rating?.stars ?? 0;
  comment.value = value?.rating?.comment ?? '';
}, { immediate: true });

const answered = computed(() => siteCriteria.filter((criterion) => scores[criterion] > 0).length);
const progress = computed(() => Math.round((answered.value / siteCriteria.length) * 100));
const complete = computed(() => overall.value > 0 && answered.value === siteCriteria.length);
const shownStars = computed(() => hover.value || overall.value);

function reset() {
  Object.assign(scores, emptyScores());
  overall.value = 0;
  comment.value = '';
  thanks.value = false;
}

const send = useAction(
  () => api.put('/site-ratings/mine', {
    stars: overall.value,
    scores: siteCriteria.map((criterion) => ({ criterion, stars: scores[criterion] })),
    comment: comment.value,
  }),
  { done: () => { thanks.value = true; } },
);

const list = useListQuery(['role', 'from', 'to'] as const);
const { data: ratings, error: listError } = useApiQuery<SiteRatingList>(() => (canSeeAll.value ? '/site-ratings' : null), list.params);
const columns: Column[] = [
  { key: 'fullName', label: 'Người gửi' },
  { key: 'role', label: 'Vai trò' },
  { key: 'stars', label: 'Hài lòng chung', align: 'center' },
  { key: 'average', label: 'Điểm trung bình', align: 'center' },
  { key: 'comment', label: 'Góp ý' },
  { key: 'updatedAt', label: 'Thời điểm', nowrap: true },
  { key: 'actions', label: 'Thao tác', align: 'right' },
];
const chart = computed(() => [5, 4, 3, 2, 1].map((stars) => ({ stars, count: ratings.value?.summary.stars[stars - 1] ?? 0 })));
const chartTotal = computed(() => chart.value.reduce((sum, row) => sum + row.count, 0));
const chartMax = computed(() => Math.max(...chart.value.map((row) => row.count), 1));
const groupScores = computed(() => groups.map((group) => {
  const values = group.criteria
    .map((criterion) => ratings.value?.summary.criteria.find((row) => row.criterion === criterion)?.average)
    .filter((value): value is number => value != null);
  return { title: group.title, average: values.length ? Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10 : null };
}));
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
  <BasePanel :title="t('Đánh giá hệ thống')" :description="t('Ý kiến của bạn giúp EduPractic ngày càng hoàn thiện.')">
    <LoadState v-if="!mine" :error="error" />
    <form v-else class="survey" @submit.prevent="complete && send.execute()">
      <section class="progress-card">
        <div class="progress-head">
          <span>{{ t('Tiến độ khảo sát') }}</span>
          <b>{{ progress }}%</b>
        </div>
        <div class="progress-track" role="progressbar" :aria-valuenow="progress" aria-valuemin="0" aria-valuemax="100">
          <span :style="{ width: `${progress}%` }" />
        </div>
        <p>{{ t('Đã đánh giá {done}/{total} tiêu chí', { done: answered, total: siteCriteria.length }) }}</p>
      </section>

      <h3>1. {{ t('Thông tin người đánh giá') }}</h3>
      <p class="field-label">{{ t('Vai trò sử dụng hệ thống') }}</p>
      <p class="role-chip">{{ session.role ? roleLabel(session.role) : '—' }}</p>

      <h3>2. {{ t('Đánh giá chất lượng hệ thống') }}</h3>
      <p class="scale-note">{{ t('1 – Rất không đồng ý · 2 – Không đồng ý · 3 – Trung lập · 4 – Đồng ý · 5 – Hoàn toàn đồng ý') }}</p>
      <section v-for="group in groups" :key="group.title" class="group-card">
        <h4>{{ t(group.title) }}</h4>
        <div v-for="criterion in group.criteria" :key="criterion" class="criterion">
          <p>{{ siteCriteria.indexOf(criterion) + 1 }}. {{ t(criterionLabel[criterion]) }}</p>
          <div class="score-row" role="radiogroup" :aria-label="t(criterionLabel[criterion])">
            <button
              v-for="value in 5"
              :key="value"
              type="button"
              role="radio"
              :aria-checked="scores[criterion] === value"
              :aria-label="t(agree[value - 1]!)"
              :class="{ chosen: scores[criterion] === value }"
              @click="scores[criterion] = value; thanks = false"
            >{{ value }}</button>
          </div>
        </div>
      </section>

      <h3>3. {{ t('Mức độ hài lòng chung') }}</h3>
      <section class="overall-card">
        <p>{{ t('Bạn đánh giá EduPractic bao nhiêu sao?') }}</p>
        <div class="star-row" role="radiogroup" :aria-label="t('Mức độ hài lòng chung')" @mouseleave="hover = 0">
          <button
            v-for="value in 5"
            :key="value"
            type="button"
            role="radio"
            :aria-checked="overall === value"
            :aria-label="t('{count} sao', { count: value })"
            @mouseenter="hover = value"
            @focus="hover = value"
            @blur="hover = 0"
            @click="overall = value; thanks = false"
          >
            <Star :size="32" :class="value <= shownStars ? 'fill-[#f5a623] text-[#f5a623]' : 'text-muted'" />
          </button>
        </div>
        <p class="star-caption">{{ shownStars ? t(starLabels[shownStars - 1]!) : t('Chọn mức độ hài lòng') }}</p>
      </section>

      <h3>4. {{ t('Ý kiến đóng góp') }}</h3>
      <label class="comment-label">
        {{ t('Bạn mong muốn EduPractic cải thiện hoặc bổ sung điều gì?') }}
        <span>({{ t('không bắt buộc') }})</span>
        <textarea v-model="comment" class="input min-h-28" maxlength="1000" :placeholder="t('Chia sẻ trải nghiệm, khó khăn hoặc đề xuất của bạn...')" @input="thanks = false" />
      </label>
      <NoticeBox v-if="thanks">{{ t('Cảm ơn bạn đã góp ý. Đánh giá đã được ghi nhận.') }}</NoticeBox>
      <div class="survey-actions">
        <p>{{ t('Thời gian thực hiện: 2–3 phút') }}</p>
        <div>
          <BaseButton variant="gray" type="button" @click="reset">{{ t('Làm lại') }}</BaseButton>
          <BaseButton type="submit" :disabled="!complete" :pending="send.pending">{{ t('Gửi đánh giá') }}</BaseButton>
        </div>
      </div>
    </form>
  </BasePanel>

  <template v-if="canSeeAll">
    <BasePanel :title="t('Thống kê đánh giá hệ thống')">
      <div v-if="ratings" class="stat-grid">
        <div class="stat-card"><Users :size="18" /><p>{{ t('Tổng lượt đánh giá') }}</p><b>{{ formatNumber(ratings.summary.count) }}</b></div>
        <div class="stat-card"><Star :size="18" /><p>{{ t('Điểm trung bình') }}</p><b>{{ ratings.summary.average == null ? '—' : `${formatNumber(ratings.summary.average)}/5` }}</b></div>
        <div class="stat-card"><ThumbsUp :size="18" /><p>{{ t('Tỷ lệ hài lòng') }}</p><b>{{ ratings.summary.satisfaction == null ? '—' : `${formatNumber(ratings.summary.satisfaction)}%` }}</b><small>{{ t('Tỷ lệ đánh giá 4 hoặc 5 sao.') }}</small></div>
        <div class="stat-card"><MessageSquare :size="18" /><p>{{ t('Ý kiến đóng góp') }}</p><b>{{ formatNumber(ratings.summary.comments) }}</b></div>
      </div>
      <div v-if="ratings" class="chart-block">
        <p class="block-title">{{ t('Phân bố mức độ hài lòng') }}</p>
        <EmptyState v-if="chartTotal === 0">{{ t('Chưa có đánh giá nào.') }}</EmptyState>
        <ul v-else class="bar-list">
          <li v-for="row in chart" :key="row.stars">
            <span>{{ row.stars }} ★</span>
            <span class="bar-track"><span :style="{ width: `${(row.count / chartMax) * 100}%` }" /></span>
            <b>{{ row.count }}</b>
          </li>
        </ul>
      </div>
      <div v-if="ratings" class="chart-block">
        <p class="block-title">{{ t('Điểm đánh giá theo tiêu chí') }}</p>
        <ul class="group-bars">
          <li v-for="group in groupScores" :key="group.title">
            <div><span>{{ t(group.title) }}</span><b>{{ group.average == null ? '—' : `${formatNumber(group.average)}/5` }}</b></div>
            <span class="bar-track"><span :style="{ width: `${((group.average ?? 0) / 5) * 100}%` }" /></span>
          </li>
        </ul>
      </div>
    </BasePanel>

    <BasePanel :title="t('Danh sách phản hồi người dùng')">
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
      <DataTable :columns="columns" :data="ratings" :error="listError" :row-key="(row: SiteRatingRow) => row.id" :min-width="860" empty="Không có đánh giá nào phù hợp." @page="list.setPage" @page-size="list.setPageSize">
        <template #fullName="{ row }"><b>{{ row.fullName }}</b><br /><span class="text-muted">{{ row.username }}</span></template>
        <template #role="{ row }">{{ roleShort(row.role) }}</template>
        <template #stars="{ row }">{{ row.stars }}</template>
        <template #average="{ row }">{{ formatNumber(row.average) }}</template>
        <template #comment="{ row }">{{ row.comment || '—' }}</template>
        <template #updatedAt="{ row }">{{ formatDateTime(row.updatedAt) }}</template>
        <template #actions="{ row }">
          <BaseButton size="sm" variant="light" @click="viewing = row">{{ t('Chi tiết') }}</BaseButton>
        </template>
      </DataTable>
    </BasePanel>
  </template>

  <BaseModal v-if="viewing" :title="t('Chi tiết đánh giá')" wide @close="viewing = null">
    <DetailList
      :items="[
        { label: 'Người gửi', value: `${viewing.fullName} (${viewing.username})` },
        { label: 'Vai trò', value: roleLabel(viewing.role) },
        { label: 'Hài lòng chung', value: `${viewing.stars}/5` },
        { label: 'Điểm trung bình', value: `${formatNumber(viewing.average)}/5` },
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
</template>

<style scoped>
.survey { width: 100%; }
.progress-card, .group-card, .overall-card {
  margin-bottom: 16px;
  padding: 14px 16px;
  border: 1px solid var(--color-line);
  border-radius: 14px;
  background: var(--color-brand-soft);
}
.progress-head, .survey-actions, .group-bars li div, .bar-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.progress-track, .bar-track {
  display: block;
  height: 8px;
  margin: 8px 0;
  overflow: hidden;
  border-radius: 999px;
  background: var(--color-line);
}
.progress-track span, .bar-track span { display: block; height: 100%; border-radius: inherit; background: var(--color-brand); }
.progress-card p, .scale-note, .star-caption, .survey-actions p, .stat-card p, .stat-card small { color: var(--color-muted); }
h3 { margin: 18px 0 8px; font-size: 16px; }
h4 { margin-bottom: 10px; font-size: 15px; }
.field-label, .comment-label { display: block; margin-bottom: 8px; font-weight: 600; }
.role-chip {
  display: inline-flex;
  margin-bottom: 8px;
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  font-weight: 600;
}
.scale-note { margin-bottom: 12px; font-size: 13px; }
.criterion + .criterion { margin-top: 14px; }
.criterion p { margin-bottom: 8px; font-weight: 600; }
.score-row { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
.score-row button {
  min-height: 40px;
  border: 1px solid var(--color-line);
  border-radius: 10px;
  background: var(--color-surface);
  font-weight: 700;
}
.score-row button.chosen { background: var(--color-brand); border-color: var(--color-brand); color: white; }
.overall-card { text-align: center; }
.star-row { display: flex; justify-content: center; gap: 6px; margin: 10px 0 6px; }
.star-caption { color: var(--color-brand-ink); font-weight: 600; }
.comment-label span { font-weight: 400; color: var(--color-muted); }
.comment-label textarea { display: block; width: 100%; margin-top: 8px; }
.survey-actions { margin-top: 16px; flex-wrap: wrap; }
.survey-actions div { display: flex; gap: 8px; }
.stat-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-bottom: 16px; }
.stat-card { padding: 12px 14px; border: 1px solid var(--color-line); border-radius: 14px; background: var(--color-brand-soft); }
.stat-card svg { color: var(--color-brand-ink); }
.stat-card b { display: block; margin-top: 4px; font-size: 22px; }
.chart-block { margin-bottom: 16px; }
.block-title { margin-bottom: 8px; font-weight: 700; }
.bar-list, .group-bars { display: grid; gap: 8px; }
.bar-list li { display: grid; grid-template-columns: 42px 1fr 28px; }
.bar-list .bar-track, .group-bars .bar-track { margin: 0; }
.group-bars b { color: var(--color-brand-ink); }
.detail-scores { display: grid; gap: 8px; margin-top: 16px; }
.detail-scores li { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--color-line); }
.detail-scores b { color: var(--color-brand-ink); white-space: nowrap; }
@media (min-width: 720px) {
  .stat-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
</style>
