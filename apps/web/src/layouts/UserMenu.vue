<script setup lang="ts">
import { ChevronDown, LogOut, Settings } from '@lucide/vue';
import { computed, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { useApiQuery } from '@/composables/useApiQuery';
import { useMenu } from '@/composables/useMenu';
import { roleInitials, roleShort } from '@/lib/labels';
import { useSessionStore } from '@/stores/session';
import { t } from '@/lib/i18n';
import { pageNamed } from '@/router/navigation';
import LanguageMenu from './LanguageMenu.vue';
import NoticeMenu from './NoticeMenu.vue';

const session = useSessionStore();
const route = useRoute();
const router = useRouter();
const open = useMenu();
/** Only one panel beside the menu at a time. */
const panel = ref<'notices' | 'language' | null>(null);
watch(open, () => (panel.value = null));
const mailbox = pageNamed('notifications');
const hasMailbox = computed(() => session.canOpen(mailbox.roles, mailbox.permits));
// Asked again every 30 seconds, so the badge appears without a reload.
const { data: notices } = useApiQuery<{ count: number }>(() => (hasMailbox.value ? '/notifications/unread-count' : null), {}, 30_000);
const unread = computed(() => notices.value?.count ?? 0);
// Students already have a bell with this number next to the menu.
const showsBadge = computed(() => unread.value > 0 && !session.acts('STUDENT'));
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
      class="relative flex h-[46px] items-center gap-2.5 rounded-xl border border-line bg-surface pr-3 pl-1.5 text-left text-sm hover:border-hover-line hover:bg-hover"
      :aria-expanded="open"
      aria-haspopup="true"
      @click="open = !open"
    >
      <span class="grid size-[34px] place-items-center rounded-full bg-accent-soft font-extrabold text-accent-ink" aria-hidden="true">{{ roleInitials(session.role!) }}</span>
      <span class="max-tablet:sr-only">
        <b class="block max-w-[130px] truncate tablet:max-w-[170px]">{{ session.user!.fullName }}</b>
        <span class="mt-0.5 block text-xs text-muted">{{ roleShort(session.role!) }}</span>
      </span>
      <span v-if="showsBadge" class="absolute -top-1.5 -right-1.5 min-w-5 rounded-full bg-accent-soft px-1 text-center text-xs leading-5 font-extrabold text-accent-ink">
        <span aria-hidden="true">+{{ unread > 99 ? '99' : unread }}</span><span class="sr-only">{{ t('{count} thông báo chưa đọc', { count: unread }) }}</span>
      </span>
      <ChevronDown :size="15" class="text-muted" aria-hidden="true" />
    </button>
    <div v-if="open" class="absolute right-0 z-20 mt-2 w-80 max-w-[calc(100vw-14px)] tablet:w-56 rounded-xl border border-line bg-surface p-1.5 shadow-menu">
      <NoticeMenu v-if="hasMailbox" :model-value="panel === 'notices'" :unread="unread" @update:model-value="panel = $event ? 'notices' : null" />
      <LanguageMenu :model-value="panel === 'language'" @update:model-value="panel = $event ? 'language' : null" />
      <RouterLink :to="{ name: 'settings' }" class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-base hover:bg-canvas"><Settings :size="16" aria-hidden="true" /><span>{{ t('Tài khoản của tôi') }}</span></RouterLink>
      <button type="button" class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-base hover:bg-canvas" @click="logout"><LogOut :size="16" aria-hidden="true" /><span>{{ t('Đăng xuất') }}</span></button>
    </div>
  </div>
</template>
