<script setup lang="ts">
import { reactive, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { api } from '@/api/client';
import type { StudentDetail } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import DetailList from '@/components/DetailList.vue';
import FormField from '@/components/FormField.vue';
import FormModal from '@/components/FormModal.vue';
import LoadState from '@/components/LoadState.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { formatDate } from '@/lib/format';
import { genderLabel } from '@/lib/labels';
import { t } from '@/lib/i18n';

const { data: student, error } = useApiQuery<StudentDetail>('/students/me');
const editing = ref(false);
const form = reactive({ email: '', phone: '' });
watch(editing, () => Object.assign(form, { email: student.value?.email ?? '', phone: student.value?.phone ?? '' }));
const save = useAction(() => api.patch('/students/me/contact', form), { inline: true, success: 'Đã cập nhật thông tin liên hệ.', done: () => (editing.value = false) });

const columns: Column[] = [
  { key: 'planName', label: 'Đợt kiến tập' }, { key: 'groupName', label: 'Nhóm' }, { key: 'hostSchoolName', label: 'Cơ sở tiếp nhận' }, { key: 'display', label: 'Trạng thái' },
];
</script>

<template>
  <LoadState v-if="!student" :error="error" />
  <template v-else>
    <BasePanel :title="t('Thông tin cá nhân')" :description="t('Nếu mã sinh viên, họ tên, lớp hoặc ngày sinh chưa đúng, hãy báo cán bộ quản lý kiến tập.')">
      <template #actions><BaseButton icon="edit" variant="light" @click="editing = true">{{ t('Sửa liên hệ') }}</BaseButton></template>
      <DetailList
        :items="[
          { label: 'Mã sinh viên', value: student.studentCode }, { label: 'Họ và tên', value: student.fullName }, { label: 'Lớp', value: student.className }, { label: 'Khóa học', value: student.cohort },
          { label: 'Ngành', value: student.majorName }, { label: 'Ngày sinh', value: formatDate(student.dateOfBirth) }, { label: 'Giới tính', value: genderLabel(student.gender) },
          { label: 'Email', value: student.email }, { label: 'Số điện thoại', value: student.phone },
        ]"
      />
    </BasePanel>
    <BasePanel :title="t('Các đợt kiến tập của tôi')">
      <DataTable :columns="columns" :data="{ data: student.enrollments }" :row-key="(row) => row.id" empty="Bạn chưa tham gia đợt kiến tập nào đã được công bố.">
        <template #planName="{ row }"><RouterLink :to="{ name: 'students-detail', params: { id: row.id } }" class="link">{{ row.planName }}</RouterLink></template>
        <template #display="{ row }"><StatusPill kind="enrollment" :value="row.display" /></template>
      </DataTable>
    </BasePanel>
    <FormModal v-if="editing" :title="t('Sửa thông tin liên hệ')" :pending="save.pending" :error="save.error" @submit="save.execute()" @close="editing = false">
      <FormField label="Email" full><input v-model="form.email" class="input" type="email" /></FormField>
      <FormField label="Số điện thoại" full><input v-model="form.phone" class="input" type="tel" maxlength="20" /></FormField>
    </FormModal>
  </template>
</template>
