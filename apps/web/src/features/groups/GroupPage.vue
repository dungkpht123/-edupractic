<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { api } from '@/api/client';
import type { GroupDetail, PlanDetail } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import DetailList from '@/components/DetailList.vue';
import LoadState from '@/components/LoadState.vue';
import RowActions from '@/components/RowActions.vue';
import StatusPill from '@/components/StatusPill.vue';
import { ask } from '@/composables/confirm';
import { useDetailTitle } from '@/composables/pageTitle';
import { useApiQuery } from '@/composables/useApiQuery';
import { useRecordPlan } from '@/composables/useCurrentPlan';
import { t } from '@/lib/i18n';
import { useSessionStore } from '@/stores/session';
import AddMembers from './AddMembers.vue';
import GroupForm from './GroupForm.vue';

const session = useSessionStore();
const route = useRoute();
const { data: group, error } = useApiQuery<GroupDetail>(`/groups/${route.params.id}`);
const { data: plan } = useApiQuery<PlanDetail>(() => (group.value ? `/plans/${group.value.planId}` : null));
useDetailTitle(() => group.value?.name);
useRecordPlan(() => group.value?.planId);

const canEdit = computed(() => session.acts('MANAGER') && ['APPROVED', 'PUBLISHED'].includes(plan.value?.status ?? ''));
const isStudent = computed(() => session.role === 'STUDENT');
const columns = computed<Column[]>(() => [
  { key: 'studentCode', label: 'Mã SV', nowrap: true }, { key: 'fullName', label: 'Họ và tên' }, { key: 'className', label: 'Ngành/lớp' },
  ...(isStudent.value ? [] : [{ key: 'phone', label: 'Số điện thoại', nowrap: true } as const]), { key: 'display', label: 'Trạng thái' },
  ...(canEdit.value ? [{ key: 'actions', label: 'Thao tác', align: 'center' } as const] : []),
]);

const adding = ref(false);
const editing = ref(false);
const remove = (row: GroupDetail['members'][number]) =>
  ask({
    title: t('Đưa ra khỏi nhóm'), message: t('Đưa {name} ra khỏi {group}? Sinh viên vẫn ở trong đợt kiến tập.', { name: row.fullName, group: group.value!.name }),
    confirmLabel: t('Đưa ra khỏi nhóm'), danger: true, success: 'Đã đưa sinh viên ra khỏi nhóm.', run: () => api.delete(`/groups/${group.value!.id}/members/${row.enrollmentId}`),
  });
</script>

<template>
  <LoadState v-if="!group" :error="error" />
  <template v-else>
    <BasePanel :title="t('Phân công')">
      <template v-if="canEdit" #actions><BaseButton icon="edit" variant="light" @click="editing = true">{{ t('Sửa phân công') }}</BaseButton></template>
      <DetailList
        :items="[
          { label: 'Đợt kiến tập', value: plan?.name }, { label: 'Mã đoàn', value: group.delegationCode }, { label: 'Cơ sở tiếp nhận', value: group.hostSchoolName },
          { label: 'Giảng viên hướng dẫn', value: group.lecturerName }, { label: 'Giáo viên cơ sở', value: group.mentorName }, { label: 'Số sinh viên', value: group.studentCount },
        ]"
      />
    </BasePanel>
    <BasePanel :title="t('Thành viên nhóm')">
      <template v-if="canEdit" #actions><BaseButton icon="addPerson" @click="adding = true">{{ t('Xếp sinh viên vào nhóm') }}</BaseButton></template>
      <DataTable :columns="columns" :data="{ data: group.members }" :row-key="(row) => row.enrollmentId" empty="Nhóm chưa có sinh viên nào.">
        <template #studentCode="{ row }">
          <template v-if="isStudent">{{ row.studentCode }}</template>
          <RouterLink v-else :to="{ name: 'students-detail', params: { id: row.enrollmentId } }" class="link">{{ row.studentCode }}</RouterLink>
        </template>
        <template #fullName="{ row }"><b>{{ row.fullName }}</b></template>
        <template #display="{ row }"><StatusPill kind="enrollment" :value="row.display" /></template>
        <template #actions="{ row }">
          <RowActions :actions="[
            (row.display === 'CONFIRMED' || row.display === 'ONGOING') && { label: t('Đưa ra khỏi nhóm'), icon: 'removePerson', run: () => remove(row), isDanger: true },
          ]" />
        </template>
      </DataTable>
    </BasePanel>
    <AddMembers v-if="adding && plan" :group="group" :plan="plan" @close="adding = false" />
    <GroupForm
      v-if="editing"
      :delegation="{ id: group.delegationId, code: group.delegationCode, hostSchoolId: group.hostSchoolId, hostSchoolName: group.hostSchoolName }"
      :group="group"
      @close="editing = false"
    />
  </template>
</template>
