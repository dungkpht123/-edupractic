<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '@/api/client';
import type { PlanDetail, Readiness } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import BaseTabs from '@/components/BaseTabs.vue';
import DetailList from '@/components/DetailList.vue';
import LoadState from '@/components/LoadState.vue';
import NoticeBox from '@/components/NoticeBox.vue';
import RowActions from '@/components/RowActions.vue';
import StatusPill from '@/components/StatusPill.vue';
import { ask } from '@/composables/confirm';
import { useDetailTitle } from '@/composables/pageTitle';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { useTab } from '@/composables/useListQuery';
import PlanSchoolsPanel from '@/features/schools/PlanSchoolsPanel.vue';
import { formatDateRange } from '@/lib/format';
import { t } from '@/lib/i18n';
import { semesterLabel } from '@/lib/labels';
import { useSessionStore } from '@/stores/session';
import DirectivesTab from './DirectivesTab.vue';
import EvaluationTab from './EvaluationTab.vue';
import HistoryTab from './HistoryTab.vue';
import PlanForm from './PlanForm.vue';
import RequirementsTab from './RequirementsTab.vue';

const session = useSessionStore();
const route = useRoute();
const router = useRouter();
const id = route.params.id as string;
const { data: plan, error } = useApiQuery<PlanDetail>(`/plans/${id}`);
useDetailTitle(() => plan.value?.name);

const isOffice = computed(() => session.acts('MANAGER', 'LEADER'));
const isManager = computed(() => session.acts('MANAGER'));
const isLeader = computed(() => session.acts('LEADER'));
const { data: readiness } = useApiQuery<Readiness>(() => (isOffice.value ? `/plans/${id}/readiness` : null));

const tabs = computed(() => [
  { value: 'info', label: 'Thông tin' } as const,
  ...(isOffice.value ? [{ value: 'schools', label: 'Cơ sở' } as const] : []),
  ...(session.role === 'STUDENT' ? [] : [{ value: 'evaluation', label: 'Đánh giá' } as const]),
  { value: 'requirements', label: 'Hạng mục hồ sơ' } as const,
  ...(isOffice.value ? [{ value: 'directives', label: 'Chỉ đạo' } as const, { value: 'history', label: 'Lịch sử' } as const] : []),
]);
const tab = useTab(() => tabs.value.map((item) => item.value));

const { planId, select } = useCurrentPlan();
const editing = ref(false);
const step = (action: string, body?: object) => api.post(`/plans/${id}/${action}`, body);

const submit = () =>
  ask({
    title: t('Trình duyệt kế hoạch'), message: t('Sau khi trình, kế hoạch không sửa được cho đến khi lãnh đạo phê duyệt hoặc trả lại.'),
    confirmLabel: t('Trình duyệt'), success: 'Đã trình kế hoạch.', run: () => step('submit'),
  });
const approve = () =>
  ask({
    title: t('Phê duyệt kế hoạch'), message: t('Phê duyệt {name}? Cán bộ quản lý có thể phân công và công bố sau bước này.', { name: plan.value!.name }),
    confirmLabel: t('Phê duyệt'), success: 'Đã phê duyệt kế hoạch.', run: () => step('approve'),
  });
const giveBack = () =>
  ask({
    title: t('Trả lại kế hoạch'), message: t('Kế hoạch trở về dự thảo để cán bộ quản lý chỉnh sửa.'), confirmLabel: t('Trả lại'), needsReason: true,
    success: 'Đã trả lại kế hoạch.', run: (reason) => step('return', { reason }),
  });
const publish = () =>
  ask({
    title: t('Công bố kế hoạch'), message: t('Sinh viên, giảng viên và giáo viên cơ sở được phân công sẽ nhận thông báo và xem được kế hoạch.'),
    confirmLabel: t('Công bố'), success: 'Đã công bố kế hoạch.', run: () => step('publish'),
  });
const close = () =>
  ask({
    title: t('Kết thúc đợt kiến tập'), message: t('Sau khi kết thúc, mọi dữ liệu của đợt chỉ còn để xem. Thao tác này không hoàn tác được.'), confirmLabel: t('Kết thúc'),
    success: 'Đã kết thúc đợt kiến tập.', run: () => step('close'),
  });
const cancel = () =>
  ask({
    title: t('Hủy kế hoạch'), message: t('Nếu đợt đã công bố kết quả, hệ thống từ chối hủy và giữ nguyên điểm để tra cứu. Khi được phép hủy, mọi hoạt động của đợt dừng lại và không hoàn tác được.'), confirmLabel: t('Hủy kế hoạch'), danger: true, needsReason: true,
    success: 'Đã hủy kế hoạch.', run: (reason) => step('cancel', { reason }),
  });
const remove = () =>
  ask({
    title: t('Xóa bản dự thảo'), message: t('Xóa {name} cùng danh sách ghi danh và cơ sở dự kiến?', { name: plan.value!.name }), confirmLabel: t('Xóa'), danger: true,
    success: 'Đã xóa bản dự thảo.',
    run: async () => {
      await api.delete(`/plans/${id}`);
      await router.push({ name: 'plans' });
    },
  });
function open() {
  select(id);
  void router.push({ name: 'dashboard' });
}
</script>

<template>
  <LoadState v-if="!plan" :error="error" />
  <template v-else>
    <BasePanel :title="plan.code" :description="formatDateRange(plan.startDate, plan.endDate)">
      <template #actions>
        <StatusPill kind="plan" :value="plan.status" />
        <BaseButton icon="switch" v-if="plan.id !== planId" variant="light" @click="open">{{ t('Chuyển sang đợt này') }}</BaseButton>
        <template v-if="isManager && plan.status === 'DRAFT'">
          <BaseButton icon="edit" variant="light" @click="editing = true">{{ t('Sửa') }}</BaseButton>
          <BaseButton icon="send" :disabled="!readiness || readiness.blocking.length > 0" @click="submit">{{ t('Trình duyệt') }}</BaseButton>
          <RowActions size="md" :actions="[{ label: t('Xóa'), icon: 'delete', run: remove, isDanger: true }]" />
        </template>
        <template v-if="isLeader && plan.status === 'SUBMITTED'">
          <BaseButton icon="sendBack" variant="gray" @click="giveBack">{{ t('Trả lại') }}</BaseButton>
          <BaseButton icon="confirm" @click="approve">{{ t('Phê duyệt') }}</BaseButton>
        </template>
        <BaseButton icon="publish" v-if="isManager && plan.status === 'APPROVED'" @click="publish">{{ t('Công bố') }}</BaseButton>
        <BaseButton icon="finish" v-if="isManager && plan.status === 'PUBLISHED'" variant="light" :disabled="!readiness || readiness.blocking.length > 0" @click="close">{{ t('Kết thúc đợt') }}</BaseButton>
        <RowActions size="md" v-if="isLeader && (plan.status === 'APPROVED' || plan.status === 'PUBLISHED')" :actions="[{ label: t('Hủy kế hoạch'), icon: 'refuse', run: cancel, isDanger: true }]" />
      </template>
      <NoticeBox v-if="readiness && (readiness.blocking.length || readiness.warnings.length)">
        <template v-if="readiness.blocking.length">
          <b>{{ plan.status === 'DRAFT' ? t('Chưa thể trình duyệt:') : t('Chưa thể kết thúc đợt:') }}</b>
          <ul class="mt-1 list-disc pl-5"><li v-for="item in readiness.blocking" :key="item">{{ item }}</li></ul>
        </template>
        <template v-if="readiness.warnings.length">
          <b class="block" :class="{ 'mt-2': readiness.blocking.length }">{{ t('Cần lưu ý:') }}</b>
          <ul class="mt-1 list-disc pl-5"><li v-for="item in readiness.warnings" :key="item">{{ item }}</li></ul>
        </template>
      </NoticeBox>
    </BasePanel>

    <BaseTabs v-model="tab" :tabs="tabs" />
    <BasePanel v-if="tab === 'info'" :title="t('Thông tin kế hoạch')">
      <DetailList
        :items="[
          { label: 'Năm học', value: plan.academicYear }, { label: 'Học kỳ', value: semesterLabel(plan.semester) }, { label: 'Thời gian', value: formatDateRange(plan.startDate, plan.endDate) },
          ...(isOffice ? [{ label: 'Người trình', value: plan.submittedBy?.name } as const, { label: 'Người phê duyệt', value: plan.approvedBy?.name } as const] : []),
          { label: 'Mục tiêu', value: plan.objectives, full: true }, { label: 'Nội dung', value: plan.content, full: true },
        ]"
      />
    </BasePanel>
    <PlanSchoolsPanel v-else-if="tab === 'schools'" :plan="plan" :title="t('Cơ sở tiếp nhận')" />
    <EvaluationTab v-else-if="tab === 'evaluation'" :plan="plan" />
    <RequirementsTab v-else-if="tab === 'requirements'" :plan="plan" />
    <DirectivesTab v-else-if="tab === 'directives'" :plan="plan" />
    <HistoryTab v-else :plan-id="plan.id" />
    <PlanForm v-if="editing" :plan="plan" @close="editing = false" />
  </template>
</template>
