<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { api } from '@/api/client';
import type { Profile } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import DetailList from '@/components/DetailList.vue';
import FormField from '@/components/FormField.vue';
import FormModal from '@/components/FormModal.vue';
import LoadState from '@/components/LoadState.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { t } from '@/lib/i18n';
import { roleLabel } from '@/lib/labels';
import { useSessionStore } from '@/stores/session';

/** Everyone changes their own contact details, and a school mentor their position. Names and codes belong to the office. */
const session = useSessionStore();
const { data: profile, error } = useApiQuery<Profile>('/profile');
const isMentor = computed(() => session.role === 'MENTOR');
const editing = ref(false);
const form = reactive({ email: '', phone: '', position: '' });
watch(editing, () => Object.assign(form, { email: profile.value?.email ?? '', phone: profile.value?.phone ?? '', position: profile.value?.position ?? '' }));
const save = useAction(
  async () => {
    await api.patch('/profile', form);
    await session.reload();
  },
  { inline: true, success: 'Đã cập nhật thông tin cá nhân.', done: () => (editing.value = false) },
);
</script>

<template>
  <BasePanel :title="t('Thông tin cá nhân')" :description="t('Nếu họ tên, mã số, lớp hoặc nơi công tác chưa đúng, hãy báo cán bộ quản lý kiến tập.')">
    <template v-if="profile" #actions><BaseButton icon="edit" variant="light" @click="editing = true">{{ t('Cập nhật') }}</BaseButton></template>
    <LoadState v-if="!profile" :error="error" />
    <DetailList
      v-else
      :items="[
        { label: 'Họ và tên', value: profile.fullName }, { label: 'Tên đăng nhập', value: profile.username }, { label: 'Vai trò', value: profile.roles.map(roleLabel).join(', ') },
        { label: 'Email', value: profile.email }, { label: 'Số điện thoại', value: profile.phone },
        ...(profile.lecturerCode ? [{ label: 'Mã giảng viên', value: profile.lecturerCode } as const, { label: 'Học hàm, học vị', value: profile.academicTitle } as const] : []),
        ...(profile.hostSchoolName ? [{ label: 'Nơi công tác', value: profile.hostSchoolName } as const, { label: 'Chức vụ', value: profile.position } as const] : []),
        ...(profile.studentCode
          ? [{ label: 'Mã sinh viên', value: profile.studentCode } as const, { label: 'Lớp', value: profile.className } as const, { label: 'Khóa học', value: profile.cohort } as const, { label: 'Ngành', value: profile.majorName } as const]
          : []),
      ]"
    />
  </BasePanel>
  <FormModal v-if="editing" :title="t('Cập nhật thông tin cá nhân')" :pending="save.pending" :error="save.error" @submit="save.execute()" @close="editing = false">
    <FormField label="Email" optional full><input v-model="form.email" class="input" type="email" /></FormField>
    <FormField label="Số điện thoại" optional full><input v-model="form.phone" class="input" type="tel" maxlength="20" /></FormField>
    <FormField v-if="isMentor" label="Chức vụ" optional full><input v-model="form.position" class="input" maxlength="100" /></FormField>
  </FormModal>
</template>
