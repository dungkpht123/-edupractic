<script setup lang="ts">
import { X } from '@lucide/vue';
import { computed, ref } from 'vue';
import { api } from '@/api/client';
import type { EvaluationConfig, PlanRow, SupervisorKind } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import FormError from '@/components/FormError.vue';
import FormField from '@/components/FormField.vue';
import LoadState from '@/components/LoadState.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { formatNumber } from '@/lib/format';
import { t } from '@/lib/i18n';
import { roleLabel } from '@/lib/labels';
import { useSessionStore } from '@/stores/session';

const props = defineProps<{ plan: PlanRow }>();
const session = useSessionStore();
const { data, error } = useApiQuery<EvaluationConfig>(`/plans/${props.plan.id}/evaluation-config`);
const canEdit = computed(() => session.acts('MANAGER') && props.plan.status === 'DRAFT');
const kinds: SupervisorKind[] = ['LECTURER', 'MENTOR'];

/** A copy to edit. Null while the panel is read only. */
const draft = ref<EvaluationConfig | null>(null);
const shown = computed(() => draft.value ?? data.value);
const weightOf = (kind: SupervisorKind) => (kind === 'LECTURER' ? shown.value?.lecturerWeight : shown.value?.mentorWeight);
const criteriaOf = (kind: SupervisorKind) => shown.value!.criteria.filter((c) => c.evaluatorKind === kind);
const maxOf = (kind: SupervisorKind) => criteriaOf(kind).reduce((sum, c) => sum + (Number(c.maxScore) || 0), 0);

let added = 0;
const addCriterion = (evaluatorKind: SupervisorKind) => draft.value!.criteria.push({ id: `new-${added++}`, evaluatorKind, name: '', maxScore: 1 });
const addLevel = () => draft.value!.gradeLevels.push({ id: `new-${added++}`, label: '', minScore: 0, isPassing: false });
const removeFrom = (rows: { id: string }[], id: string) => rows.splice(rows.findIndex((row) => row.id === id), 1);

const save = useAction(() => api.put(`/plans/${props.plan.id}/evaluation-config`, draft.value), {
  inline: true, success: 'Đã lưu cách đánh giá.', done: () => (draft.value = null),
});
function edit() {
  save.error = '';
  draft.value = JSON.parse(JSON.stringify(data.value)) as EvaluationConfig;
}
</script>

<template>
  <LoadState v-if="!shown" :error="error" />
  <form v-else @submit.prevent="save.execute()">
    <BasePanel :title="t('Cách đánh giá')" :description="t('Điểm mỗi phía được quy về thang 10 rồi nhân trọng số. Không sửa được sau khi trình duyệt.')">
      <template v-if="canEdit" #actions>
        <BaseButton v-if="!draft" variant="light" @click="edit">{{ t('Sửa cách đánh giá') }}</BaseButton>
        <template v-else>
          <BaseButton variant="gray" @click="draft = null">{{ t('Hủy') }}</BaseButton>
          <BaseButton type="submit" :pending="save.pending">{{ t('Lưu') }}</BaseButton>
        </template>
      </template>
      <FormError v-if="draft" :message="save.error" class="mt-0! mb-4" />
      <div class="grid gap-4 desktop:grid-cols-2">
        <section v-for="kind in kinds" :key="kind" class="rounded-xl border border-line p-4">
          <h3 class="text-base font-bold">{{ roleLabel(kind) }}</h3>
          <FormField v-if="draft" label="Trọng số (%)" class="mt-3">
            <input v-if="kind === 'LECTURER'" v-model.number="draft.lecturerWeight" class="input" type="number" min="0" max="100" step="1" required />
            <input v-else v-model.number="draft.mentorWeight" class="input" type="number" min="0" max="100" step="1" required />
          </FormField>
          <p v-else class="mt-1.5 text-sm text-muted">{{ t('Trọng số {weight}%, tổng điểm tối đa {max}', { weight: weightOf(kind) ?? '—', max: formatNumber(maxOf(kind)) }) }}</p>
          <ul class="mt-3">
            <li v-for="criterion in criteriaOf(kind)" :key="criterion.id" class="flex items-center gap-2 border-t border-row py-2.5">
              <template v-if="draft">
                <input v-model="criterion.name" class="input flex-1" required maxlength="200" :aria-label="t('Tên tiêu chí')" />
                <input v-model.number="criterion.maxScore" class="input w-20! text-right" type="number" min="0.25" step="0.25" required :aria-label="t('Điểm tối đa')" />
                <button type="button" class="rounded-lg p-1.5 text-muted hover:bg-hover hover:text-ink" :aria-label="t('Xóa tiêu chí')" @click="removeFrom(draft.criteria, criterion.id)"><X :size="16" /></button>
              </template>
              <template v-else><span class="flex-1 text-base leading-normal">{{ criterion.name }}</span><b class="text-base tabular-nums">{{ formatNumber(criterion.maxScore) }}</b></template>
            </li>
            <li v-if="criteriaOf(kind).length === 0" class="border-t border-row py-2.5 text-base text-muted">{{ t('Chưa có tiêu chí.') }}</li>
          </ul>
          <BaseButton v-if="draft" size="sm" variant="light" class="mt-2" @click="addCriterion(kind)">{{ t('Thêm tiêu chí') }}</BaseButton>
        </section>
      </div>
    </BasePanel>

    <BasePanel :title="t('Thang xếp loại')" :description="t('Sinh viên được xếp vào mức cao nhất có điểm sàn không vượt quá điểm tổng kết.')">
      <div class="overflow-x-auto">
        <table class="w-full max-w-[640px] border-collapse">
          <thead>
            <tr class="bg-head text-left text-xs font-[750] tracking-[0.4px] text-muted uppercase">
              <th scope="col" class="px-[11px] py-[13px]">{{ t('Xếp loại') }}</th>
              <th scope="col" class="px-[11px] py-[13px]">{{ t('Điểm từ') }}</th>
              <th scope="col" class="px-[11px] py-[13px]">{{ t('Kết quả') }}</th>
              <td v-if="draft" />
            </tr>
          </thead>
          <tbody>
            <tr v-for="level in shown.gradeLevels" :key="level.id" class="border-b border-row last:border-0">
              <template v-if="draft">
                <td class="px-[11px] py-2"><input v-model="level.label" class="input" required maxlength="50" :aria-label="t('Tên mức xếp loại')" /></td>
                <td class="w-32 px-[11px] py-2"><input v-model.number="level.minScore" class="input text-right" type="number" min="0" max="10" step="0.01" required :aria-label="t('Điểm sàn')" /></td>
                <td class="px-[11px] py-2"><label class="flex cursor-pointer items-center gap-2 text-base"><input v-model="level.isPassing" type="checkbox" class="check" /><span>{{ t('Đạt yêu cầu') }}</span></label></td>
                <td class="w-10"><button type="button" class="rounded-lg p-1.5 text-muted hover:bg-hover hover:text-ink" :aria-label="t('Xóa mức xếp loại')" @click="removeFrom(draft.gradeLevels, level.id)"><X :size="16" /></button></td>
              </template>
              <template v-else>
                <td class="px-[11px] py-3.5 text-base font-bold">{{ level.label }}</td>
                <td class="px-[11px] py-3.5 text-base tabular-nums">{{ formatNumber(level.minScore) }}</td>
                <td class="px-[11px] py-3.5 text-base">{{ level.isPassing ? t('Đạt yêu cầu') : t('Không đạt yêu cầu') }}</td>
              </template>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="shown.gradeLevels.length === 0" class="py-3 text-base text-muted">{{ t('Chưa có mức xếp loại.') }}</p>
      <BaseButton v-if="draft" size="sm" variant="light" class="mt-3" @click="addLevel">{{ t('Thêm mức xếp loại') }}</BaseButton>
    </BasePanel>
  </form>
</template>
