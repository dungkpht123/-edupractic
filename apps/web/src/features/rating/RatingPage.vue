<script setup lang="ts">
import { Star } from '@lucide/vue';
import { computed, reactive, ref, watch } from 'vue';
import { api } from '@/api/client';
import type { SiteCriterion, SiteRating } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import BaseTabs from '@/components/BaseTabs.vue';
import LoadState from '@/components/LoadState.vue';
import NoticeBox from '@/components/NoticeBox.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { useTab } from '@/composables/useListQuery';
import { formatDateTime } from '@/lib/format';
import { t } from '@/lib/i18n';
import { roleLabel } from '@/lib/labels';
import { useSessionStore } from '@/stores/session';
import RatingStatistics from './RatingStatistics.vue';
import { agree, criterionLabel, groups, siteCriteria, starLabels } from './survey';

const emptyScores = (): Record<SiteCriterion, number> => ({
  LOOK: 0, LAYOUT: 0, EASE: 0, FIT: 0, CLEAR: 0, FLOW: 0, SPEED: 0, STABLE: 0, ACCURATE: 0, TIME: 0, EFFECT: 0, REUSE: 0,
});

const session = useSessionStore();
const canSeeAll = computed(() => session.acts('ADMIN', 'SUPER_ADMIN'));
const tab = useTab(() => (canSeeAll.value ? ['survey', 'statistics'] as const : ['survey'] as const));

const { data: mine, error } = useApiQuery<{ rating: SiteRating | null }>('/site-ratings/mine');
const scores = reactive(emptyScores());
const overall = ref(0);
const hover = ref(0);
const comment = ref('');
const thanks = ref(false);
// What the form showed after it was last loaded or sent. A reload leaves the form alone once it was changed after that.
const answers = () => JSON.stringify([overall.value, comment.value, scores]);
let settled = answers();
watch([mine, () => session.user?.id], ([value, userId], [, previousId]) => {
  if (userId !== previousId) {
    reset();
    settled = answers();
  }
  if (answers() !== settled) return;
  for (const criterion of siteCriteria) scores[criterion] = value?.rating?.scores.find((row) => row.criterion === criterion)?.stars ?? 0;
  overall.value = value?.rating?.stars ?? 0;
  comment.value = value?.rating?.comment ?? '';
  settled = answers();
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
  async () => {
    const sent = answers();
    await api.put('/site-ratings/mine', {
      stars: overall.value,
      scores: siteCriteria.map((criterion) => ({ criterion, stars: scores[criterion] })),
      comment: comment.value,
    });
    settled = sent;
  },
  { done: () => { thanks.value = answers() === settled; } },
);
</script>

<template>
  <BaseTabs v-if="canSeeAll" v-model="tab" :tabs="[{ value: 'survey', label: 'Phiếu đánh giá' }, { value: 'statistics', label: 'Thống kê & biểu đồ' }]" />
  <RatingStatistics v-if="tab === 'statistics'" />
  <BasePanel v-if="tab === 'survey'" :title="t('Đánh giá hệ thống')" :description="t('Ý kiến của bạn giúp EduPractic ngày càng hoàn thiện.')">
    <LoadState v-if="!mine" :error="error" />
    <form v-else class="survey" @submit.prevent="complete && send.execute()">
      <NoticeBox v-if="mine.rating" class="mb-4">{{ t('Bạn đã gửi đánh giá lúc {time}. Bạn có thể sửa điểm hoặc nội dung góp ý bên dưới rồi bấm Cập nhật đánh giá.', { time: formatDateTime(mine.rating.updatedAt) }) }}</NoticeBox>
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
          <BaseButton icon="reset" variant="gray" type="button" @click="reset">{{ t('Làm lại') }}</BaseButton>
          <BaseButton icon="send" type="submit" :disabled="!complete" :pending="send.pending">{{ t(mine.rating ? 'Cập nhật đánh giá' : 'Gửi đánh giá') }}</BaseButton>
        </div>
      </div>
    </form>
  </BasePanel>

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
.progress-head, .survey-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.progress-track {
  display: block;
  height: 8px;
  margin: 8px 0;
  overflow: hidden;
  border-radius: 999px;
  background: var(--color-line);
}
.progress-track span { display: block; height: 100%; border-radius: inherit; background: var(--color-brand); }
.progress-card p, .scale-note, .star-caption, .survey-actions p { color: var(--color-muted); }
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
</style>
