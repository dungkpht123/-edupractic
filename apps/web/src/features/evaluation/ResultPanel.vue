<script setup lang="ts">
import { computed } from 'vue';
import type { StudentResult } from '@/api/types';
import BasePanel from '@/components/BasePanel.vue';
import EmptyState from '@/components/EmptyState.vue';
import LetterGrade from '@/components/LetterGrade.vue';
import LoadState from '@/components/LoadState.vue';
import NoticeBox from '@/components/NoticeBox.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { formatDate, formatDateTime, formatScore } from '@/lib/format';
import { t } from '@/lib/i18n';
import { roleLabel, supervisorLabel } from '@/lib/labels';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const props = defineProps<{ enrollmentId: string }>();
const { data, error } = useApiQuery<StudentResult>(() => `/enrollments/${props.enrollmentId}/result`);
const result = computed(() => data.value?.result);
const sides = computed(() =>
  result.value
    ? [
        { name: roleLabel('LECTURER'), score: result.value.lecturerScore, weight: result.value.lecturerWeight },
        { name: supervisorLabel('MENTOR'), score: result.value.mentorScore, weight: result.value.mentorWeight },
      ].filter((side) => side.weight > 0)
    : [],
);
</script>

<template>
  <BasePanel :title="t('Kết quả kiến tập')">
    <template v-if="result" #actions>
      <StatusPill v-if="result.status !== 'PUBLISHED'" kind="result" :value="result.status" />
      <StatusPill v-else kind="enrollment" :value="result.outcome" />
    </template>
    <LoadState v-if="!data" :error="error" />
    <EmptyState v-else-if="!result">{{ session.role === 'STUDENT' ? t('Giảng viên chưa công bố điểm của bạn. Bạn sẽ nhận thông báo khi có kết quả.') : t('Chưa đủ phiếu đánh giá để tính kết quả.') }}</EmptyState>
    <template v-else>
      <div class="flex flex-wrap items-center gap-x-10 gap-y-4">
        <div>
          <strong class="block text-[40px] leading-none tabular-nums">{{ formatScore(result.finalScore) }}</strong>
          <span class="mt-2 flex items-center gap-2 text-base"><LetterGrade :letter="result.letter" />{{ t('Xếp loại: {grade}', { grade: result.gradeLabel }) }}</span>
          <span class="mt-1.5 block text-base">{{ t('Thang 4: {point}', { point: formatScore(result.point) }) }}</span>
        </div>
        <dl class="grid gap-2 text-base">
          <div v-for="side in sides" :key="side.name" class="flex gap-2"><dt class="text-muted">{{ side.name }} ({{ side.weight }}%):</dt><dd class="font-bold tabular-nums">{{ formatScore(side.score) }}</dd></div>
          <div v-if="result.publishedAt" class="flex gap-2"><dt class="text-muted">{{ t('Ngày công bố:') }}</dt><dd>{{ formatDate(result.publishedAt) }}</dd></div>
        </dl>
      </div>
      <NoticeBox v-if="result.missingEvidence.length">
        {{ t('Còn thiếu minh chứng bắt buộc: {list}.', { list: result.missingEvidence.join(', ') }) }}
        <template v-if="result.status !== 'PUBLISHED'">{{ t('Nếu công bố lúc này, sinh viên sẽ bị ghi nhận Không hoàn thành.') }}</template>
      </NoticeBox>
    </template>
    <section v-if="data?.history.length" class="mt-5 border-t border-line pt-4">
      <h3 class="text-base font-bold">{{ t('Các lần công bố trước') }}</h3>
      <ul>
        <li v-for="version in data.history" :key="version.id" class="border-b border-row py-3 text-base last:border-0">
          <div class="flex flex-wrap items-center gap-2">
            <b class="tabular-nums">{{ formatScore(version.finalScore) }}</b><LetterGrade :letter="version.letter" />
            <span>{{ t('Xếp loại: {grade}', { grade: version.gradeLabel }) }}</span><StatusPill kind="enrollment" :value="version.outcome" />
          </div>
          <p class="mt-1 text-sm text-muted">{{ t('Công bố {published} · Thu hồi {reopened} · {name}', { published: formatDateTime(version.publishedAt), reopened: formatDateTime(version.reopenedAt), name: version.reopenedBy }) }}</p>
          <p class="mt-1 text-sm">{{ t('Lý do thu hồi: {reason}', { reason: version.reason }) }}</p>
        </li>
      </ul>
    </section>
  </BasePanel>
</template>
