<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import type { EvidenceRow, Items, Paged, Requirement } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import ExportButton from '@/components/ExportButton.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import LoadState from '@/components/LoadState.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { useListQuery } from '@/composables/useListQuery';
import { useSelection } from '@/composables/useSelection';
import { useMyEnrollment } from '@/composables/useMyEnrollment';
import { formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { optionsOf, supervisorLabel } from '@/lib/labels';
import { pageNamed } from '@/router/navigation';
import { useSessionStore } from '@/stores/session';
import EvidenceList from './EvidenceList.vue';
import EvidenceModal from './EvidenceModal.vue';

const session = useSessionStore();
const isStudent = computed(() => session.role === 'STUDENT');
const isSupervisor = computed(() => session.role === 'LECTURER' || session.role === 'MENTOR');
const { plan, planPath } = useCurrentPlan();
const { enrollmentId, error: enrollmentError } = useMyEnrollment();

const list = useListQuery(['status', 'requirementId', 'mine']);
const picked = useSelection(() => `${plan.value?.id ?? ''}|${session.role}|${list.search.value}|${list.sort.value}|${list.dir.value}|${JSON.stringify(list.filters.value)}`);
const submissionsPath = planPath('/submissions');
const { data, error } = useApiQuery<Paged<EvidenceRow>>(() => (isStudent.value ? null : submissionsPath()), list.params);
const { data: requirements } = useApiQuery<Items<Requirement>>(planPath('/requirements'));
const opened = ref<EvidenceRow | null>(null);

const columns: Column[] = [
  { key: 'studentCode', label: 'Mã SV', nowrap: true }, { key: 'fullName', label: 'Họ và tên' }, { key: 'requirementTitle', label: 'Tên hồ sơ/minh chứng' },
  { key: 'dueAt', label: 'Hạn nộp', nowrap: true }, { key: 'reviewerKind', label: 'Người phụ trách' }, { key: 'status', label: 'Tình trạng' },
  { key: 'actions', label: 'Thao tác', align: 'right' },
];
</script>

<template>
  <template v-if="isStudent">
    <EvidenceList v-if="enrollmentId" :enrollment-id="enrollmentId" />
    <LoadState v-else :error="enrollmentError" />
  </template>
  <BasePanel v-else :title="plan?.name" :description="t(pageNamed('tracking').description)">
    <ListToolbar :search="list.search.value" @search="list.set({ search: $event })" @clear="list.clear()">
      <FilterSelect
        label="Tất cả hạng mục"
        :options="(requirements?.data ?? []).map((r) => ({ value: r.id, label: r.title }))"
        :model-value="list.filters.value.requirementId"
        @update:model-value="list.set({ requirementId: $event })"
      />
      <FilterSelect label="Tất cả tình trạng" :options="optionsOf('evidence')" :model-value="list.filters.value.status" @update:model-value="list.set({ status: $event })" />
      <label v-if="isSupervisor" class="flex cursor-pointer items-center gap-2 px-1 text-sm">
        <input type="checkbox" class="check" :checked="list.filters.value.mine === '1'" @change="list.set({ mine: list.filters.value.mine ? '' : '1' })" />
        <span>{{ t('Chỉ hồ sơ chờ tôi duyệt') }}</span>
      </label>
      <ExportButton v-if="plan" :path="`/plans/${plan.id}/submissions/export`" :query="list.params.value" :selection="picked" :total="data?.meta.total" />
    </ListToolbar>
    <DataTable :columns="columns" :data="data" :error="error" :row-key="(row) => `${row.enrollmentId}:${row.requirementId}`" :min-width="820" empty="Không có hồ sơ nào phù hợp." selectable :is-selected="picked.has" @toggle="picked.toggle" @toggle-page="picked.togglePage" @page="list.setPage" @page-size="list.setPageSize" @sort="list.setSort" :sort="list.sort.value" :dir="list.dir.value">
      <template #studentCode="{ row }"><RouterLink :to="{ name: 'students-detail', params: { id: row.enrollmentId } }" class="link">{{ row.studentCode }}</RouterLink></template>
      <template #fullName="{ row }"><b>{{ row.fullName }}</b><br /><span class="text-muted">{{ row.groupName ?? t('Chưa có nhóm') }}</span></template>
      <template #requirementTitle="{ row }">{{ row.requirementTitle }}<span v-if="!row.isMandatory" class="text-muted"> ({{ t('không bắt buộc') }})</span></template>
      <template #dueAt="{ row }">{{ formatDate(row.dueAt) }}</template>
      <template #reviewerKind="{ row }">{{ supervisorLabel(row.reviewerKind) }}</template>
      <template #status="{ row }">
        <StatusPill kind="evidence" :value="row.status" />
        <span v-if="row.submittedAt" class="mt-1 block text-xs text-muted">
          {{ t('Nộp {date}', { date: formatDate(row.submittedAt) }) }}<b v-if="row.isLate" class="text-accent-ink"> ({{ t('trễ hạn') }})</b>
        </span>
      </template>
      <template #actions="{ row }">
        <BaseButton v-if="row.canReview" size="sm" @click="opened = row">{{ t('Duyệt') }}</BaseButton>
        <BaseButton v-else-if="row.submissionId" size="sm" variant="light" @click="opened = row">{{ t('Xem') }}</BaseButton>
      </template>
    </DataTable>
  </BasePanel>
  <EvidenceModal v-if="opened" :enrollment-id="opened.enrollmentId" :requirement-id="opened.requirementId" :student-name="opened.fullName" @close="opened = null" />
</template>
