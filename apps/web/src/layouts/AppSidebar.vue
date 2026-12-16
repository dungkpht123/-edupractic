<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import type { Role } from '@/api/types';
import { useApiQuery } from '@/composables/useApiQuery';
import { roleLabel } from '@/lib/labels';
import { navigation, pageNamed } from '@/router/navigation';
import { useSessionStore } from '@/stores/session';
import { t } from '@/lib/i18n';
import BrandMark from './BrandMark.vue';

const session = useSessionStore();
const route = useRoute();
const router = useRouter();

const groups = computed(() =>
  navigation
    .map((group) => ({ ...group, pages: group.pages.filter((page) => session.canOpen(page.roles, page.permits)) }))
    .filter((group) => group.pages.length > 0),
);
const { data: unread } = useApiQuery<{ count: number }>('/notifications/unread-count');

async function switchRole(event: Event) {
  const role = (event.target as HTMLSelectElement).value as Role;
  const page = route.meta.page;
  // Leave a screen that the new role cannot open, and any record opened under the old role.
  const target = page ? pageNamed(page) : null;
  if (!target || (role !== 'SUPER_ADMIN' && !target.roles.includes(role))) await router.push({ name: 'dashboard' });
  else await router.push({ name: page });
  session.setRole(role);
}
</script>

<template>
  <aside class="flex h-dvh flex-col gap-6 short:gap-2 bg-sidebar px-3 pt-[27px] pb-5 short:pt-4 short:pb-3 text-white [&_:focus-visible]:outline-white">
    <div class="border-b border-[#ffffff35] px-3 pb-[22px] short:pb-3"><BrandMark compact /></div>

    <div v-if="session.user!.roles.length > 1" class="px-2">
      <label for="role-select" class="mb-2.5 ml-[3px] block text-sm font-[750] tracking-[1.5px] uppercase short:mb-1">{{ t('Vai trò đang xem') }}</label>
      <select id="role-select" class="w-full rounded-xl border border-[#ffffff38] bg-[#00000022] p-[13px] text-white short:p-2 short:text-base" :value="session.role!" @change="switchRole">
        <option v-for="role in session.user!.roles" :key="role" :value="role" class="text-ink">{{ roleLabel(role) }}</option>
      </select>
    </div>

    <nav class="-mr-3 flex min-h-0 flex-1 flex-col gap-[5px] overflow-y-auto short:gap-0.5 pr-3 [scrollbar-color:#ffffff50_transparent] [scrollbar-width:thin]" :aria-label="t('Menu chính')">
      <template v-for="group in groups" :key="group.heading">
        <div class="px-3.5 pt-[15px] pb-[7px] short:pt-2 short:pb-0.5 text-sm tracking-[2px] uppercase">{{ t(group.heading) }}</div>
        <RouterLink
          v-for="page in group.pages"
          :key="page.name"
          :to="{ name: page.name }"
          class="flex items-center gap-[13px] rounded-[13px] px-[15px] py-3.5 text-lg short:gap-2.5 short:py-1.5 short:text-base -outline-offset-2 transition-colors duration-150"
          :class="route.meta.page === page.name ? 'bg-sidebar-active font-extrabold text-sidebar-active-ink' : 'hover:bg-[#00000022]'"
          :aria-current="route.meta.page === page.name ? 'page' : undefined"
        >
          <component :is="page.icon" :size="20" class="shrink-0" aria-hidden="true" />
          <span class="min-w-0 flex-1">{{ t(page.title) }}</span>
          <span v-if="page.name === 'notifications' && unread?.count" class="rounded-[20px] bg-accent-soft px-2 py-0.5 text-xs font-extrabold text-accent-ink">
            {{ unread.count }}<span class="sr-only"> {{ t('chưa đọc') }}</span>
          </span>
        </RouterLink>
      </template>
    </nav>
  </aside>
</template>
