<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import type { EnrollmentDetail } from '@/api/types';
import BasePanel from '@/components/BasePanel.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import DetailList from '@/components/DetailList.vue';
import LoadState from '@/components/LoadState.vue';
import NoticeBox from '@/components/NoticeBox.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { useDetailTitle } from '@/composables/pageTitle';
import ProposalPanel from '@/features/evaluation/ProposalPanel.vue';
import ResultPanel from '@/features/evaluation/ResultPanel.vue';
import EnrollmentFeedback from '@/features/feedback/EnrollmentFeedback.vue';
import EvidenceList from '@/features/tracking/EvidenceList.vue';
import { formatDate, formatDateTime } from '@/lib/format';
import { useSessionStore } from '@/stores/session';
import { t } from '@/lib/i18n';

const session = useSessionStore();
const route = useRoute();
const id = route.params.id as string;
const { data: item, error } = useApiQuery<EnrollmentDetail>(`/enrollments/${id}`);
useDetailTitle(() => item.value?.fullName);

const isOffice = computed(() => session.acts('MANAGER', 'LEADER'));
const isSupervisor = computed(() => session.role === 'LECTURER' || session.role === 'MENTOR');
const columns: Column[] = [
  { key: 'code', label: 'Mã', nowrap: true }, { key: 'title', label: 'Hoạt động' }, { key: 'startAt', label: 'Thời gian', nowrap: true },
  { key: 'display', label: 'Tình trạng' }, { key: 'status', label: 'Điểm danh' },
];
</script>

<template>
  <LoadState v-if="!item" :error="error" />
  <template v-else>
    <BasePanel :title="t('Thông tin kiến tập')">
      <template #actions>
        <StatusPill kind="enrollment" :value="item.display" />
        <RouterLink v-if="session.role !== 'STUDENT'" :to="{ name: 'journal', query: { search: item.studentCode } }" class="link text-sm">{{ t('Xem nhật ký') }}</RouterLink>
        <RouterLink v-if="isSupervisor" :to="{ name: 'evaluation-detail', params: { id } }" class="link text-sm">{{ t('Mở phiếu đánh giá') }}</RouterLink>
      </template>
      <DetailList
        :items="[
          { label: 'Mã sinh viên', value: item.studentCode }, { label: 'Lớp', value: item.className }, { label: 'Khóa học', value: item.cohort }, { label: 'Ngành', value: item.majorName },
          { label: 'Đợt kiến tập', value: item.planName }, { label: 'Nhóm', value: item.groupName }, { label: 'Cơ sở tiếp nhận', value: item.hostSchoolName },
          { label: 'Giảng viên hướng dẫn', value: item.lecturerName }, { label: 'Giáo viên cơ sở', value: item.mentorName },
          { label: 'Liên hệ', value: [item.phone, item.email].filter(Boolean).join(' · ') },
          ...(session.role === 'MENTOR' ? [] : [{ label: 'Ngày sinh', value: formatDate(item.dateOfBirth) } as const]),
        ]"
      />
      <NoticeBox v-if="item.withdrawalReason">{{ t('Đã rút khỏi đợt. Lý do: {reason}', { reason: item.withdrawalReason }) }}</NoticeBox>
    </BasePanel>
    <ResultPanel :enrollment-id="id" />
    <ProposalPanel v-if="isOffice" :enrollment-id="id" />
    <EvidenceList :enrollment-id="id" />
    <BasePanel :title="t('Hoạt động và điểm danh')">
      <DataTable :columns="columns" :data="{ data: item.attendance }" :row-key="(row) => row.activityId" empty="Nhóm chưa có hoạt động nào.">
        <template #title="{ row }"><b>{{ row.title }}</b></template>
        <template #startAt="{ row }">{{ formatDateTime(row.startAt) }}</template>
        <template #display="{ row }"><StatusPill kind="activity" :value="row.display" /></template>
        <template #status="{ row }"><StatusPill v-if="row.status" kind="attendance" :value="row.status" /><span v-else class="text-muted">{{ t('Chưa điểm danh') }}</span></template>
      </DataTable>
    </BasePanel>
    <EnrollmentFeedback :enrollment="item" />
  </template>
</template>
