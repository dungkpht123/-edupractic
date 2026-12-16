<script setup lang="ts">
import { computed } from 'vue';
import BasePanel from '@/components/BasePanel.vue';
import BaseTabs from '@/components/BaseTabs.vue';
import FormField from '@/components/FormField.vue';
import { useTab } from '@/composables/useListQuery';
import PasswordForm from '@/features/auth/PasswordForm.vue';
import { lang, t } from '@/lib/i18n';
import { theme } from '@/lib/theme';
import { useSessionStore } from '@/stores/session';
import CatalogsTab from './CatalogsTab.vue';
import ProfilePanel from './ProfilePanel.vue';

const session = useSessionStore();
const isAdmin = computed(() => session.role === 'ADMIN' || session.role === 'SUPER_ADMIN');
const tab = useTab(() => (isAdmin.value ? (['account', 'catalogs'] as const) : (['account'] as const)));
</script>

<template>
  <BaseTabs v-if="isAdmin" v-model="tab" :tabs="[{ value: 'account', label: 'Tài khoản của tôi' }, { value: 'catalogs', label: 'Danh mục dùng chung' }]" />
  <CatalogsTab v-if="tab === 'catalogs'" />
  <template v-else>
    <ProfilePanel />
    <BasePanel :title="t('Giao diện và ngôn ngữ')" :description="t('Lựa chọn được nhớ trên trình duyệt này.')">
      <div class="grid gap-3.5 tablet:max-w-[520px] tablet:grid-cols-2">
        <FormField label="Ngôn ngữ"><select v-model="lang" class="input"><option value="vi" lang="vi">{{ t('Tiếng Việt') }}</option><option value="en" lang="en">English</option></select></FormField>
        <FormField label="Chế độ hiển thị">
          <select v-model="theme" class="input"><option value="light">{{ t('Giao diện sáng') }}</option><option value="dark">{{ t('Giao diện tối') }}</option></select>
        </FormField>
      </div>
    </BasePanel>
    <BasePanel :title="t('Đổi mật khẩu')"><PasswordForm class="max-w-[420px]" /></BasePanel>
  </template>
</template>
