<script setup lang="ts">
import { computed } from 'vue';
import BasePanel from '@/components/BasePanel.vue';
import BaseTabs from '@/components/BaseTabs.vue';
import { useTab } from '@/composables/useListQuery';
import PasswordForm from '@/features/auth/PasswordForm.vue';
import { t } from '@/lib/i18n';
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
  <!-- Light or dark mode is in the top bar and the language in the user menu, on every page. -->
  <div v-else class="grid items-start gap-x-[17px] desktop:grid-cols-[minmax(0,1fr)_400px]">
    <div class="min-w-0"><ProfilePanel /></div>
    <BasePanel :title="t('Đổi mật khẩu')"><PasswordForm class="max-w-[420px]" /></BasePanel>
  </div>
</template>
