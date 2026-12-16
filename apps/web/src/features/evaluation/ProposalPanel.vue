<script setup lang="ts">
import { computed, reactive, watch } from 'vue';
import { api } from '@/api/client';
import type { ProposalForm } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import FormError from '@/components/FormError.vue';
import FormField from '@/components/FormField.vue';
import LoadState from '@/components/LoadState.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { formatDateTime, formatScore } from '@/lib/format';
import { t } from '@/lib/i18n';
import { supervisorLabel } from '@/lib/labels';

/** Both evaluation forms side by side, and the grade the lecturer proposes from them. */
const props = defineProps<{ enrollmentId: string }>();
const { data, error } = useApiQuery<ProposalForm>(() => `/enrollments/${props.enrollmentId}/proposal`);
const sides = computed(() =>
  data.value
    ? [
        { kind: 'LECTURER' as const, weight: data.value.lecturerWeight, ...data.value.lecturer }, { kind: 'MENTOR' as const, weight: data.value.mentorWeight, ...data.value.mentor },
      ].filter((side) => side.weight > 0)
    : [],
);
const form = reactive({ gradeLevelId: '', note: '' });
// Filled once the forms are in. What is being typed stays.
watch(() => data.value?.canPropose, (canPropose) => {
  if (!canPropose || form.gradeLevelId) return;
  form.gradeLevelId = data.value!.proposal?.gradeLevelId ?? data.value!.suggestedGradeId ?? '';
  form.note = data.value!.proposal?.note ?? '';
}, { immediate: true });
const save = useAction(() => api.put(`/enrollments/${props.enrollmentId}/proposal`, form), { inline: true, success: 'Đã gửi đề xuất xếp loại.' });
</script>

<template>
  <BasePanel :title="t('Tổng hợp nhận xét và đề xuất xếp loại')" :description="t('Cán bộ quản lý thấy đề xuất này khi tổng hợp kết quả. Điểm tổng kết do hệ thống tính theo trọng số.')">
    <LoadState v-if="!data" :error="error" />
    <template v-else>
      <div class="grid gap-3 tablet:grid-cols-2">
        <div v-for="side in sides" :key="side.kind" class="rounded-xl border border-line p-3.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <b class="text-base">{{ supervisorLabel(side.kind) }} ({{ side.weight }}%)</b><StatusPill kind="evaluation" :value="side.status" />
          </div>
          <p v-if="side.score !== null" class="mt-2 text-2xl font-bold tabular-nums">{{ formatScore(side.score) }}</p>
          <p v-if="side.comment" class="mt-1.5 text-base leading-relaxed whitespace-pre-line">{{ side.comment }}</p>
          <p v-else-if="side.status === 'SUBMITTED' && side.score === null" class="mt-2 text-sm leading-relaxed text-muted">{{ t('Điểm của giáo viên cơ sở hiện ra sau khi bạn nộp phiếu của mình.') }}</p>
        </div>
      </div>
      <p v-if="data.finalScore !== null" class="mt-4 text-base">{{ t('Điểm tổng kết theo trọng số:') }} <b class="text-xl tabular-nums">{{ formatScore(data.finalScore) }}</b></p>
      <div v-if="data.proposal" class="mt-3 rounded-xl bg-canvas p-3.5 text-base leading-relaxed">
        <b>{{ t('Đề xuất: {grade}', { grade: data.proposal.gradeLabel }) }}</b><span class="text-sm text-muted"> · {{ data.proposal.by }} · {{ formatDateTime(data.proposal.at) }}</span>
        <p class="mt-1 whitespace-pre-line">{{ data.proposal.note }}</p>
      </div>
      <form v-if="data.canPropose" class="mt-4 grid gap-3.5" @submit.prevent="save.execute()">
        <FormField label="Xếp loại đề xuất" class="tablet:max-w-[320px]">
          <select v-model="form.gradeLevelId" class="input" required><option v-for="level in data.gradeLevels" :key="level.id" :value="level.id">{{ level.label }}</option></select>
        </FormField>
        <FormField label="Nhận xét tổng hợp"><textarea v-model="form.note" class="input" required maxlength="5000" /></FormField>
        <FormError :message="save.error" />
        <div><BaseButton type="submit" :pending="save.pending">{{ data.proposal ? t('Cập nhật đề xuất') : t('Gửi đề xuất') }}</BaseButton></div>
      </form>
      <p v-else-if="!data.proposal" class="mt-3 text-sm text-muted">{{ t('Chưa có đề xuất xếp loại.') }}</p>
    </template>
  </BasePanel>
</template>
