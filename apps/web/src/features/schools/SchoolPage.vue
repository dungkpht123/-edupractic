<script setup lang="ts">
import { ref } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import type { HostSchoolDetail } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import DetailList from '@/components/DetailList.vue';
import LoadState from '@/components/LoadState.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useDetailTitle } from '@/composables/pageTitle';
import { useApiQuery } from '@/composables/useApiQuery';
import { useSessionStore } from '@/stores/session';
import { t } from '@/lib/i18n';
import SchoolForm from './SchoolForm.vue';

const session = useSessionStore();
const route = useRoute();
const { data: school, error } = useApiQuery<HostSchoolDetail>(`/host-schools/${route.params.id}`);
useDetailTitle(() => school.value?.name);
const editing = ref(false);

const history: Column[] = [
  { key: 'planCode', label: 'Mã kế hoạch', nowrap: true }, { key: 'planName', label: 'Đợt kiến tập' }, { key: 'placed', label: 'Đã xếp / chỉ tiêu', align: 'center' },
  { key: 'status', label: 'Trạng thái' },
];
const mentors: Column[] = [
  { key: 'fullName', label: 'Họ và tên' }, { key: 'position', label: 'Chức vụ' }, { key: 'phone', label: 'Số điện thoại', nowrap: true }, { key: 'accountStatus', label: 'Tài khoản' },
];
</script>

<template>
  <LoadState v-if="!school" :error="error" />
  <template v-else>
    <BasePanel :title="t('Thông tin cơ sở')">
      <template v-if="session.acts('MANAGER')" #actions><BaseButton icon="edit" variant="light" @click="editing = true">{{ t('Sửa thông tin') }}</BaseButton></template>
      <DetailList
        :items="[
          { label: 'Mã cơ sở', value: school.code }, { label: 'Địa chỉ', value: school.address },
          { label: 'Tình trạng hợp tác', value: school.isActive ? t('Đang hợp tác') : t('Ngừng hợp tác') }, { label: 'Đầu mối liên hệ', value: school.contactName },
          { label: 'Số điện thoại', value: school.contactPhone }, { label: 'Email', value: school.contactEmail },
          { label: 'Điều kiện tiếp nhận', value: school.receptionConditions, full: true },
        ]"
      />
    </BasePanel>
    <BasePanel :title="t('Lịch sử hợp tác')">
      <DataTable :columns="history" :data="{ data: school.history }" :row-key="(row) => row.planId" empty="Cơ sở chưa tham gia đợt kiến tập nào.">
        <template #planCode="{ row }"><RouterLink :to="{ name: 'plans-detail', params: { id: row.planId } }" class="link">{{ row.planCode }}</RouterLink></template>
        <template #placed="{ row }">{{ row.placed }}/{{ row.quota }}</template>
        <template #status="{ row }"><StatusPill kind="reception" :value="row.status" /></template>
      </DataTable>
    </BasePanel>
    <BasePanel :title="t('Giáo viên cơ sở')">
      <DataTable :columns="mentors" :data="{ data: school.mentors }" :row-key="(row) => row.id" empty="Chưa có giáo viên cơ sở nào.">
        <template #fullName="{ row }"><b>{{ row.fullName }}</b></template>
        <template #accountStatus="{ row }"><StatusPill kind="user" :value="row.accountStatus" /></template>
      </DataTable>
    </BasePanel>
    <SchoolForm v-if="editing" :school="school" @close="editing = false" />
  </template>
</template>
