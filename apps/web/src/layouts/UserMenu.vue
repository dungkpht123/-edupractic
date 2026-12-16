<script setup lang="ts">
import { ChevronDown, LogOut, Settings } from '@lucide/vue';
import { onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { roleInitials, roleShort } from '@/lib/labels';
import { useSessionStore } from '@/stores/session';
import { t } from '@/lib/i18n';

const session = useSessionStore();
const route = useRoute();
const router = useRouter();
const open = ref(false);
const root = useTemplateRef('root');

const onPointer = (event: Event) => {
  if (!root.value!.contains(event.target as Node)) open.value = false;
};
onMounted(() => document.addEventListener('pointerdown', onPointer));
onUnmounted(() => document.removeEventListener('pointerdown', onPointer));
watch(() => route.fullPath, () => (open.value = false));

async function logout() {
  await session.logout();
  await router.push({ name: 'login' });
}
</script>

<template>
  <div ref="root" class="relative" @keydown.esc="open = false">
    <button
      type="button"
      class="flex items-center gap-[9px] rounded-[13px] border border-line bg-surface px-3 py-[7px] text-left text-sm hover:border-hover-line"
      :aria-expanded="open"
      aria-haspopup="true"
      @click="open = !open"
    >
      <span class="grid size-9 place-items-center rounded-full bg-accent-soft font-extrabold text-accent-ink" aria-hidden="true">{{ roleInitials(session.role!) }}</span>
      <span>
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
