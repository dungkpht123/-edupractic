<script setup lang="ts">
import { ChevronDown, LogOut, Settings } from '@lucide/vue';
import { watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { useMenu } from '@/composables/useMenu';
import { roleInitials, roleShort } from '@/lib/labels';
import { useSessionStore } from '@/stores/session';
import { t } from '@/lib/i18n';

const session = useSessionStore();
const route = useRoute();
const router = useRouter();
const open = useMenu();
watch(() => route.fullPath, () => (open.value = false));

async function logout() {
  await session.logout();
  await router.push({ name: 'login' });
}
</script>

<template>
  <div ref="menu" class="relative" @keydown.esc="open = false">
    <button
      type="button"
      class="flex h-[46px] items-center gap-2.5 rounded-xl border border-line bg-surface pr-3 pl-1.5 text-left text-sm hover:border-hover-line hover:bg-hover"
      :aria-expanded="open"
      aria-haspopup="true"
      @click="open = !open"
    >
      <span class="grid size-[34px] place-items-center rounded-full bg-accent-soft font-extrabold text-accent-ink" aria-hidden="true">{{ roleInitials(session.role!) }}</span>
      <span class="max-tablet:sr-only">
        <b class="block max-w-[130px] truncate tablet:max-w-[170px]">{{ session.user!.fullName }}</b>
        <span class="mt-0.5 block text-xs text-muted">{{ roleShort(session.role!) }}</span>
      </span>
      <ChevronDown :size="15" class="text-muted" aria-hidden="true" />
    </button>
    <div v-if="open" class="absolute right-0 z-20 mt-2 w-52 rounded-xl border border-line bg-surface p-1.5 shadow-menu">
      <RouterLink :to="{ name: 'settings' }" class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-base hover:bg-canvas"><Settings :size="16" aria-hidden="true" /><span>{{ t('Tài khoản của tôi') }}</span></RouterLink>
      <button type="button" class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-base hover:bg-canvas" @click="logout"><LogOut :size="16" aria-hidden="true" /><span>{{ t('Đăng xuất') }}</span></button>
    </div>
  </div>
</template>
