<script setup lang="ts">
import { computed } from 'vue';
import type { Result } from '@/api/types';
import BasePanel from '@/components/BasePanel.vue';
import EmptyState from '@/components/EmptyState.vue';
import LetterGrade from '@/components/LetterGrade.vue';
import LoadState from '@/components/LoadState.vue';
import NoticeBox from '@/components/NoticeBox.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { formatDate, formatScore } from '@/lib/format';
import { t } from '@/lib/i18n';
import { roleLabel, supervisorLabel } from '@/lib/labels';

const props = defineProps<{ enrollmentId: string }>();
const { data, error } = useApiQuery<{ result: Result | null }>(() => `/enrollments/${props.enrollmentId}/result`);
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
      <StatusPill v-if="result.status === 'AGGREGATED'" kind="result" value="AGGREGATED" />
      <StatusPill v-else kind="enrollment" :value="result.outcome" />
    </template>
    <LoadState v-if="!data" :error="error" />
    <EmptyState v-else-if="!result">{{ t('Kết quả chưa được công bố.') }}</EmptyState>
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
        <template v-if="result.status === 'AGGREGATED'">{{ t('Nếu công bố lúc này, sinh viên sẽ bị ghi nhận Không hoàn thành.') }}</template>
      </NoticeBox>
    </template>
  </BasePanel>
</template>
